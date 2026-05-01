const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const { db, logActivity } = require('../config/database');
const { authenticate, requireProjectAccess } = require('../middleware/auth');

const router = express.Router({ mergeParams: true });

// GET /api/projects/:projectId/tasks
router.get('/', authenticate, requireProjectAccess, (req, res) => {
  const { status, assignee, priority, search } = req.query;
  let query = `
    SELECT t.*, 
      u.name as assignee_name, u.avatar as assignee_avatar,
      c.name as creator_name,
      COUNT(tc.id) as comment_count
    FROM tasks t
    LEFT JOIN users u ON t.assignee_id = u.id
    LEFT JOIN users c ON t.created_by = c.id
    LEFT JOIN task_comments tc ON t.id = tc.task_id
    WHERE t.project_id = ?
  `;
  const params = [req.params.projectId];

  if (status) { query += ' AND t.status = ?'; params.push(status); }
  if (assignee) { query += ' AND t.assignee_id = ?'; params.push(assignee); }
  if (priority) { query += ' AND t.priority = ?'; params.push(priority); }
  if (search) { query += ' AND (t.title LIKE ? OR t.description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

  query += ' GROUP BY t.id ORDER BY t.order_index ASC, t.created_at DESC';

  const tasks = db.prepare(query).all(...params);
  res.json({ tasks: tasks.map(t => ({ ...t, tags: JSON.parse(t.tags || '[]') })) });
});

// POST /api/projects/:projectId/tasks
router.post('/', authenticate, requireProjectAccess, [
  body('title').trim().isLength({ min: 1, max: 500 }).withMessage('Title required'),
  body('description').optional().trim().isLength({ max: 5000 }),
  body('status').optional().isIn(['todo', 'in_progress', 'review', 'done', 'cancelled']),
  body('priority').optional().isIn(['low', 'medium', 'high', 'critical']),
  body('assigneeId').optional().isString(),
  body('dueDate').optional().isISO8601(),
  body('estimatedHours').optional().isFloat({ min: 0 }),
  body('tags').optional().isArray(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { title, description, status = 'todo', priority = 'medium', assigneeId, dueDate, estimatedHours, tags = [] } = req.body;
  const { projectId } = req.params;

  // Validate assignee is project member
  if (assigneeId) {
    const isMember = db.prepare('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?').get(projectId, assigneeId);
    const isAdmin = db.prepare('SELECT role FROM users WHERE id = ?').get(assigneeId);
    if (!isMember && isAdmin?.role !== 'admin') {
      return res.status(400).json({ error: 'Assignee must be a project member' });
    }
  }

  const maxOrder = db.prepare('SELECT MAX(order_index) as max FROM tasks WHERE project_id = ?').get(projectId);
  const taskId = uuidv4();

  db.prepare(`
    INSERT INTO tasks (id, title, description, status, priority, project_id, assignee_id, created_by, due_date, estimated_hours, tags, order_index)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(taskId, title, description || null, status, priority, projectId, assigneeId || null, req.user.id, dueDate || null, estimatedHours || null, JSON.stringify(tags), (maxOrder.max || 0) + 1);

  logActivity(req.user.id, 'created_task', 'task', taskId, { title, projectId });

  const task = db.prepare(`
    SELECT t.*, u.name as assignee_name, u.avatar as assignee_avatar, c.name as creator_name
    FROM tasks t
    LEFT JOIN users u ON t.assignee_id = u.id
    LEFT JOIN users c ON t.created_by = c.id
    WHERE t.id = ?
  `).get(taskId);

  res.status(201).json({ task: { ...task, tags: JSON.parse(task.tags || '[]') } });
});

// GET /api/projects/:projectId/tasks/:taskId
router.get('/:taskId', authenticate, requireProjectAccess, (req, res) => {
  const task = db.prepare(`
    SELECT t.*, u.name as assignee_name, u.avatar as assignee_avatar, c.name as creator_name
    FROM tasks t
    LEFT JOIN users u ON t.assignee_id = u.id
    LEFT JOIN users c ON t.created_by = c.id
    WHERE t.id = ? AND t.project_id = ?
  `).get(req.params.taskId, req.params.projectId);

  if (!task) return res.status(404).json({ error: 'Task not found' });

  const comments = db.prepare(`
    SELECT tc.*, u.name as user_name, u.avatar as user_avatar
    FROM task_comments tc JOIN users u ON tc.user_id = u.id
    WHERE tc.task_id = ? ORDER BY tc.created_at ASC
  `).all(req.params.taskId);

  res.json({ task: { ...task, tags: JSON.parse(task.tags || '[]'), comments } });
});

// PUT /api/projects/:projectId/tasks/:taskId
router.put('/:taskId', authenticate, requireProjectAccess, [
  body('title').optional().trim().isLength({ min: 1, max: 500 }),
  body('description').optional().trim(),
  body('status').optional().isIn(['todo', 'in_progress', 'review', 'done', 'cancelled']),
  body('priority').optional().isIn(['low', 'medium', 'high', 'critical']),
  body('assigneeId').optional(),
  body('dueDate').optional(),
  body('estimatedHours').optional().isFloat({ min: 0 }),
  body('actualHours').optional().isFloat({ min: 0 }),
  body('tags').optional().isArray(),
  body('orderIndex').optional().isInt({ min: 0 }),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const task = db.prepare('SELECT * FROM tasks WHERE id = ? AND project_id = ?').get(req.params.taskId, req.params.projectId);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  // Members can only update tasks assigned to them or created by them (unless admin/project admin)
  const isProjectAdmin = req.projectMember && ['owner', 'admin'].includes(req.projectMember?.role);
  const isGlobalAdmin = req.user.role === 'admin';
  const isTaskOwner = task.assignee_id === req.user.id || task.created_by === req.user.id;
  if (!isGlobalAdmin && !isProjectAdmin && !isTaskOwner) {
    return res.status(403).json({ error: 'You can only update tasks assigned to or created by you' });
  }

  const { title, description, status, priority, assigneeId, dueDate, estimatedHours, actualHours, tags, orderIndex } = req.body;
  const fields = {};
  if (title !== undefined) fields.title = title;
  if (description !== undefined) fields.description = description;
  if (status !== undefined) fields.status = status;
  if (priority !== undefined) fields.priority = priority;
  if (assigneeId !== undefined) fields.assignee_id = assigneeId || null;
  if (dueDate !== undefined) fields.due_date = dueDate || null;
  if (estimatedHours !== undefined) fields.estimated_hours = estimatedHours;
  if (actualHours !== undefined) fields.actual_hours = actualHours;
  if (tags !== undefined) fields.tags = JSON.stringify(tags);
  if (orderIndex !== undefined) fields.order_index = orderIndex;

  if (Object.keys(fields).length === 0) return res.status(400).json({ error: 'No updates provided' });

  const setClauses = Object.keys(fields).map(k => `${k} = ?`).join(', ');
  db.prepare(`UPDATE tasks SET ${setClauses}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
    .run(...Object.values(fields), req.params.taskId);

  const changes = {};
  if (status && status !== task.status) changes.status = { from: task.status, to: status };
  if (assigneeId !== undefined && assigneeId !== task.assignee_id) changes.assignee = true;
  logActivity(req.user.id, 'updated_task', 'task', req.params.taskId, { ...changes, taskTitle: task.title });

  const updated = db.prepare(`
    SELECT t.*, u.name as assignee_name, u.avatar as assignee_avatar, c.name as creator_name
    FROM tasks t LEFT JOIN users u ON t.assignee_id = u.id LEFT JOIN users c ON t.created_by = c.id
    WHERE t.id = ?
  `).get(req.params.taskId);

  res.json({ task: { ...updated, tags: JSON.parse(updated.tags || '[]') } });
});

// DELETE /api/projects/:projectId/tasks/:taskId
router.delete('/:taskId', authenticate, requireProjectAccess, (req, res) => {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ? AND project_id = ?').get(req.params.taskId, req.params.projectId);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const isProjectAdmin = req.projectMember && ['owner', 'admin'].includes(req.projectMember?.role);
  if (!isProjectAdmin && req.user.role !== 'admin' && task.created_by !== req.user.id) {
    return res.status(403).json({ error: 'Cannot delete this task' });
  }

  db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.taskId);
  logActivity(req.user.id, 'deleted_task', 'task', req.params.taskId, { title: task.title });
  res.json({ message: 'Task deleted' });
});

// POST /api/projects/:projectId/tasks/:taskId/comments
router.post('/:taskId/comments', authenticate, requireProjectAccess, [
  body('content').trim().isLength({ min: 1, max: 2000 }).withMessage('Comment content required'),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const task = db.prepare('SELECT id FROM tasks WHERE id = ? AND project_id = ?').get(req.params.taskId, req.params.projectId);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const commentId = uuidv4();
  db.prepare('INSERT INTO task_comments (id, task_id, user_id, content) VALUES (?, ?, ?, ?)')
    .run(commentId, req.params.taskId, req.user.id, req.body.content);

  logActivity(req.user.id, 'commented_task', 'task', req.params.taskId);

  const comment = db.prepare(`
    SELECT tc.*, u.name as user_name, u.avatar as user_avatar
    FROM task_comments tc JOIN users u ON tc.user_id = u.id WHERE tc.id = ?
  `).get(commentId);

  res.status(201).json({ comment });
});

// DELETE /api/projects/:projectId/tasks/:taskId/comments/:commentId
router.delete('/:taskId/comments/:commentId', authenticate, requireProjectAccess, (req, res) => {
  const comment = db.prepare('SELECT * FROM task_comments WHERE id = ? AND task_id = ?').get(req.params.commentId, req.params.taskId);
  if (!comment) return res.status(404).json({ error: 'Comment not found' });

  const isProjectAdmin = req.projectMember && ['owner', 'admin'].includes(req.projectMember?.role);
  if (!isProjectAdmin && req.user.role !== 'admin' && comment.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Cannot delete this comment' });
  }

  db.prepare('DELETE FROM task_comments WHERE id = ?').run(req.params.commentId);
  res.json({ message: 'Comment deleted' });
});

module.exports = router;
