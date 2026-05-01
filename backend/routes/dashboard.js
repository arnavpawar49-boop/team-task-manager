const express = require('express');
const { db } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/dashboard - main dashboard stats
router.get('/', authenticate, (req, res) => {
  const userId = req.user.id;
  const isAdmin = req.user.role === 'admin';

  // Projects accessible to this user
  const projectFilter = isAdmin
    ? 'SELECT id FROM projects'
    : 'SELECT project_id as id FROM project_members WHERE user_id = ?';

  const projectParams = isAdmin ? [] : [userId];

  // Overview stats
  const overview = db.prepare(`
    SELECT
      COUNT(DISTINCT p.id) as total_projects,
      COUNT(DISTINCT CASE WHEN p.status = 'active' THEN p.id END) as active_projects,
      COUNT(DISTINCT t.id) as total_tasks,
      COUNT(DISTINCT CASE WHEN t.status = 'done' THEN t.id END) as completed_tasks,
      COUNT(DISTINCT CASE WHEN t.status = 'in_progress' THEN t.id END) as in_progress_tasks,
      COUNT(DISTINCT CASE WHEN t.due_date < DATE('now') AND t.status NOT IN ('done','cancelled') THEN t.id END) as overdue_tasks
    FROM projects p
    JOIN (${projectFilter}) accessible ON p.id = accessible.id
    LEFT JOIN tasks t ON p.id = t.project_id
  `).get(...projectParams);

  // My tasks (assigned to me)
  const myTasks = db.prepare(`
    SELECT t.*, p.name as project_name,
      u.name as assignee_name, u.avatar as assignee_avatar
    FROM tasks t
    JOIN projects p ON t.project_id = p.id
    LEFT JOIN users u ON t.assignee_id = u.id
    WHERE t.assignee_id = ? AND t.status NOT IN ('done', 'cancelled')
    ORDER BY 
      CASE WHEN t.due_date < DATE('now') THEN 0 ELSE 1 END,
      CASE t.priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
      t.due_date ASC NULLS LAST
    LIMIT 10
  `).all(userId);

  // Overdue tasks (admin sees all, member sees their project tasks)
  const overdueTasks = db.prepare(`
    SELECT t.*, p.name as project_name,
      u.name as assignee_name, u.avatar as assignee_avatar
    FROM tasks t
    JOIN projects p ON t.project_id = p.id
    JOIN (${projectFilter}) accessible ON p.id = accessible.id
    LEFT JOIN users u ON t.assignee_id = u.id
    WHERE t.due_date < DATE('now') AND t.status NOT IN ('done','cancelled')
    ORDER BY t.due_date ASC
    LIMIT 10
  `).all(...projectParams);

  // Task status distribution
  const statusDistribution = db.prepare(`
    SELECT t.status, COUNT(*) as count
    FROM tasks t
    JOIN projects p ON t.project_id = p.id
    JOIN (${projectFilter}) accessible ON p.id = accessible.id
    GROUP BY t.status
  `).all(...projectParams);

  // Priority distribution
  const priorityDistribution = db.prepare(`
    SELECT t.priority, COUNT(*) as count
    FROM tasks t
    JOIN projects p ON t.project_id = p.id
    JOIN (${projectFilter}) accessible ON p.id = accessible.id
    WHERE t.status NOT IN ('done','cancelled')
    GROUP BY t.priority
  `).all(...projectParams);

  // Recent activity
  const recentActivity = db.prepare(`
    SELECT a.*, u.name as user_name, u.avatar as user_avatar
    FROM activity_log a JOIN users u ON a.user_id = u.id
    ${isAdmin ? '' : `WHERE a.user_id = ? OR a.entity_id IN (
      SELECT id FROM tasks WHERE project_id IN (SELECT project_id FROM project_members WHERE user_id = ?)
    )`}
    ORDER BY a.created_at DESC LIMIT 15
  `).all(...(isAdmin ? [] : [userId, userId]));

  // Task completion trend (last 7 days)
  const completionTrend = db.prepare(`
    SELECT DATE(updated_at) as date, COUNT(*) as completed
    FROM tasks t
    JOIN projects p ON t.project_id = p.id
    JOIN (${projectFilter}) accessible ON p.id = accessible.id
    WHERE t.status = 'done' AND t.updated_at >= DATE('now', '-7 days')
    GROUP BY DATE(updated_at)
    ORDER BY date
  `).all(...projectParams);

  // Team members (admin: all users; member: project teammates)
  let teamStats = [];
  if (isAdmin) {
    teamStats = db.prepare(`
      SELECT u.id, u.name, u.avatar, u.role,
        COUNT(DISTINCT t.id) as assigned_tasks,
        COUNT(DISTINCT CASE WHEN t.status = 'done' THEN t.id END) as completed_tasks,
        COUNT(DISTINCT CASE WHEN t.due_date < DATE('now') AND t.status NOT IN ('done','cancelled') THEN t.id END) as overdue_tasks
      FROM users u
      LEFT JOIN tasks t ON u.id = t.assignee_id
      GROUP BY u.id ORDER BY assigned_tasks DESC
    `).all();
  }

  // Upcoming deadlines
  const upcomingDeadlines = db.prepare(`
    SELECT t.id, t.title, t.due_date, t.priority, t.status,
      p.name as project_name, p.id as project_id,
      u.name as assignee_name, u.avatar as assignee_avatar
    FROM tasks t
    JOIN projects p ON t.project_id = p.id
    JOIN (${projectFilter}) accessible ON p.id = accessible.id
    LEFT JOIN users u ON t.assignee_id = u.id
    WHERE t.due_date BETWEEN DATE('now') AND DATE('now', '+7 days')
      AND t.status NOT IN ('done','cancelled')
    ORDER BY t.due_date ASC
    LIMIT 8
  `).all(...projectParams);

  res.json({
    overview,
    myTasks: myTasks.map(t => ({ ...t, tags: JSON.parse(t.tags || '[]') })),
    overdueTasks: overdueTasks.map(t => ({ ...t, tags: JSON.parse(t.tags || '[]') })),
    statusDistribution,
    priorityDistribution,
    recentActivity: recentActivity.map(a => ({ ...a, meta: JSON.parse(a.meta) })),
    completionTrend,
    teamStats,
    upcomingDeadlines,
  });
});

// GET /api/dashboard/search - global search
router.get('/search', authenticate, (req, res) => {
  const { q } = req.query;
  if (!q || q.length < 2) return res.json({ results: [] });

  const userId = req.user.id;
  const isAdmin = req.user.role === 'admin';
  const projectFilter = isAdmin
    ? 'SELECT id FROM projects'
    : 'SELECT project_id as id FROM project_members WHERE user_id = ?';
  const params = isAdmin ? [] : [userId];

  const tasks = db.prepare(`
    SELECT t.id, t.title, t.status, t.priority, p.name as project_name, p.id as project_id, 'task' as type
    FROM tasks t
    JOIN projects p ON t.project_id = p.id
    JOIN (${projectFilter}) accessible ON p.id = accessible.id
    WHERE t.title LIKE ? OR t.description LIKE ?
    LIMIT 5
  `).all(...params, `%${q}%`, `%${q}%`);

  const projects = db.prepare(`
    SELECT p.id, p.name, p.status, p.priority, 'project' as type
    FROM projects p
    JOIN (${projectFilter}) accessible ON p.id = accessible.id
    WHERE p.name LIKE ? OR p.description LIKE ?
    LIMIT 5
  `).all(...params, `%${q}%`, `%${q}%`);

  res.json({ results: [...projects, ...tasks] });
});

module.exports = router;
