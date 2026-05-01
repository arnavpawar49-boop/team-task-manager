const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const { db, logActivity } = require('../config/database');
const { authenticate, requireProjectAccess, requireProjectAdmin } = require('../middleware/auth');

const router = express.Router();

// GET /api/projects - list all accessible projects
router.get('/', authenticate, (req, res) => {
  let projects;
  if (req.user.role === 'admin') {
    projects = db.prepare(`
      SELECT p.*, u.name as owner_name, u.avatar as owner_avatar,
        COUNT(DISTINCT pm.user_id) as member_count,
        COUNT(DISTINCT t.id) as task_count,
        COUNT(DISTINCT CASE WHEN t.status = 'done' THEN t.id END) as completed_tasks,
        COUNT(DISTINCT CASE WHEN t.due_date < DATE('now') AND t.status NOT IN ('done','cancelled') THEN t.id END) as overdue_tasks
      FROM projects p
      JOIN users u ON p.owner_id = u.id
      LEFT JOIN project_members pm ON p.id = pm.project_id
      LEFT JOIN tasks t ON p.id = t.project_id
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `).all();
  } else {
    projects = db.prepare(`
      SELECT p.*, u.name as owner_name, u.avatar as owner_avatar,
        COUNT(DISTINCT pm2.user_id) as member_count,
        COUNT(DISTINCT t.id) as task_count,
        COUNT(DISTINCT CASE WHEN t.status = 'done' THEN t.id END) as completed_tasks,
        COUNT(DISTINCT CASE WHEN t.due_date < DATE('now') AND t.status NOT IN ('done','cancelled') THEN t.id END) as overdue_tasks,
        pm.role as my_role
      FROM projects p
      JOIN users u ON p.owner_id = u.id
      JOIN project_members pm ON p.id = pm.project_id AND pm.user_id = ?
      LEFT JOIN project_members pm2 ON p.id = pm2.project_id
      LEFT JOIN tasks t ON p.id = t.project_id
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `).all(req.user.id);
  }

  res.json({ projects });
});

// POST /api/projects - create project
router.post('/', authenticate, [
  body('name').trim().isLength({ min: 2, max: 200 }).withMessage('Name must be 2-200 characters'),
  body('description').optional().trim().isLength({ max: 2000 }),
  body('priority').optional().isIn(['low', 'medium', 'high', 'critical']),
  body('deadline').optional().isISO8601().withMessage('Valid date required'),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { name, description, priority = 'medium', deadline } = req.body;
  const projectId = uuidv4();

  try {
    const insertProject = db.prepare(`
      INSERT INTO projects (id, name, description, priority, owner_id, deadline)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertMember = db.prepare(`
      INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)
    `);

    db.transaction(() => {
      insertProject.run(projectId, name, description || null, priority, req.user.id, deadline || null);
      insertMember.run(projectId, req.user.id, 'owner');
    })();

    logActivity(req.user.id, 'created_project', 'project', projectId, { name });

    const project = db.prepare(`
      SELECT p.*, u.name as owner_name, u.avatar as owner_avatar,
        1 as member_count, 0 as task_count, 0 as completed_tasks, 0 as overdue_tasks
      FROM projects p JOIN users u ON p.owner_id = u.id WHERE p.id = ?
    `).get(projectId);

    res.status(201).json({ project });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create project' });
  }
});

// GET /api/projects/:id
router.get('/:id', authenticate, requireProjectAccess, (req, res) => {
  const project = db.prepare(`
    SELECT p.*, u.name as owner_name, u.avatar as owner_avatar
    FROM projects p JOIN users u ON p.owner_id = u.id WHERE p.id = ?
  `).get(req.params.id);

  const members = db.prepare(`
    SELECT u.id, u.name, u.email, u.avatar, pm.role, pm.joined_at
    FROM project_members pm JOIN users u ON pm.user_id = u.id
    WHERE pm.project_id = ? ORDER BY pm.role DESC, u.name
  `).all(req.params.id);

  const stats = db.prepare(`
    SELECT 
      COUNT(*) as total,
      COUNT(CASE WHEN status = 'todo' THEN 1 END) as todo,
      COUNT(CASE WHEN status = 'in_progress' THEN 1 END) as in_progress,
      COUNT(CASE WHEN status = 'review' THEN 1 END) as review,
      COUNT(CASE WHEN status = 'done' THEN 1 END) as done,
      COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled,
      COUNT(CASE WHEN due_date < DATE('now') AND status NOT IN ('done','cancelled') THEN 1 END) as overdue
    FROM tasks WHERE project_id = ?
  `).get(req.params.id);

  res.json({ project: { ...project, members, stats } });
});

// PUT /api/projects/:id
router.put('/:id', authenticate, requireProjectAccess, requireProjectAdmin, [
  body('name').optional().trim().isLength({ min: 2, max: 200 }),
  body('description').optional().trim().isLength({ max: 2000 }),
  body('status').optional().isIn(['active', 'completed', 'archived', 'on_hold']),
  body('priority').optional().isIn(['low', 'medium', 'high', 'critical']),
  body('deadline').optional().isISO8601(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { name, description, status, priority, deadline } = req.body;
  const fields = {};
  if (name !== undefined) fields.name = name;
  if (description !== undefined) fields.description = description;
  if (status !== undefined) fields.status = status;
  if (priority !== undefined) fields.priority = priority;
  if (deadline !== undefined) fields.deadline = deadline;

  if (Object.keys(fields).length === 0) return res.status(400).json({ error: 'No updates provided' });

  const setClauses = Object.keys(fields).map(k => `${k} = ?`).join(', ');
  db.prepare(`UPDATE projects SET ${setClauses}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
    .run(...Object.values(fields), req.params.id);

  logActivity(req.user.id, 'updated_project', 'project', req.params.id, fields);

  const project = db.prepare(`
    SELECT p.*, u.name as owner_name, u.avatar as owner_avatar
    FROM projects p JOIN users u ON p.owner_id = u.id WHERE p.id = ?
  `).get(req.params.id);

  res.json({ project });
});

// DELETE /api/projects/:id
router.delete('/:id', authenticate, requireProjectAccess, requireProjectAdmin, (req, res) => {
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  logActivity(req.user.id, 'deleted_project', 'project', req.params.id);
  res.json({ message: 'Project deleted successfully' });
});

// POST /api/projects/:id/members - add member
router.post('/:projectId/members', authenticate, requireProjectAccess, requireProjectAdmin, [
  body('userId').notEmpty().withMessage('User ID required'),
  body('role').optional().isIn(['admin', 'member']),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { userId, role = 'member' } = req.body;
  const { projectId } = req.params;

  const user = db.prepare('SELECT id, name, email, avatar FROM users WHERE id = ?').get(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const existing = db.prepare('SELECT * FROM project_members WHERE project_id = ? AND user_id = ?').get(projectId, userId);
  if (existing) return res.status(409).json({ error: 'User already in project' });

  db.prepare('INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)').run(projectId, userId, role);
  logActivity(req.user.id, 'added_member', 'project', projectId, { userId, role });

  res.status(201).json({ message: 'Member added', member: { ...user, role } });
});

// DELETE /api/projects/:projectId/members/:userId
router.delete('/:projectId/members/:userId', authenticate, requireProjectAccess, requireProjectAdmin, (req, res) => {
  const { projectId, userId } = req.params;

  const member = db.prepare('SELECT * FROM project_members WHERE project_id = ? AND user_id = ?').get(projectId, userId);
  if (!member) return res.status(404).json({ error: 'Member not found' });
  if (member.role === 'owner') return res.status(400).json({ error: 'Cannot remove project owner' });

  db.prepare('DELETE FROM project_members WHERE project_id = ? AND user_id = ?').run(projectId, userId);
  logActivity(req.user.id, 'removed_member', 'project', projectId, { userId });

  res.json({ message: 'Member removed' });
});

// GET /api/projects/:projectId/activity
router.get('/:projectId/activity', authenticate, requireProjectAccess, (req, res) => {
  const activities = db.prepare(`
    SELECT a.*, u.name as user_name, u.avatar as user_avatar
    FROM activity_log a JOIN users u ON a.user_id = u.id
    WHERE (a.entity_id = ? OR a.entity_id IN (SELECT id FROM tasks WHERE project_id = ?))
    ORDER BY a.created_at DESC LIMIT 50
  `).all(req.params.projectId, req.params.projectId);

  res.json({ activities: activities.map(a => ({ ...a, meta: JSON.parse(a.meta) })) });
});

module.exports = router;
