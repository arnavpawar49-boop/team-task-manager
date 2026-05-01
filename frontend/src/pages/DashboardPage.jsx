import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { dashboardApi } from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { formatDistanceToNow, format, isPast, parseISO } from 'date-fns'
import {
  FolderKanban, CheckSquare, AlertTriangle, TrendingUp,
  Clock, ArrowRight, Activity, Users
} from 'lucide-react'

const STATUS_COLORS = {
  todo: '#64748b',
  in_progress: '#3b82f6',
  review: '#a855f7',
  done: '#10b981',
  cancelled: '#ef4444',
}
const PRIORITY_COLORS = {
  low: '#10b981',
  medium: '#f59e0b',
  high: '#f87171',
  critical: '#ef4444',
}

function StatCard({ icon: Icon, label, value, color, sub }) {
  return (
    <div className="card" style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
      <div style={{ width: 44, height: 44, borderRadius: 10, background: `${color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon size={20} color={color} />
      </div>
      <div>
        <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: -1, lineHeight: 1 }}>{value ?? '—'}</div>
        <div style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>{label}</div>
        {sub && <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 2 }}>{sub}</div>}
      </div>
    </div>
  )
}

function TaskRow({ task }) {
  const isOverdue = task.due_date && isPast(parseISO(task.due_date)) && !['done', 'cancelled'].includes(task.status)
  return (
    <Link to={`/projects/${task.project_id}/tasks/${task.id}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border)', textDecoration: 'none', color: 'inherit', transition: 'var(--transition)' }}
      onMouseEnter={e => e.currentTarget.style.paddingLeft = '4px'}
      onMouseLeave={e => e.currentTarget.style.paddingLeft = '0'}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{task.title}</div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{task.project_name}</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <span className={`badge badge-${task.priority}`}>{task.priority}</span>
        {task.due_date && (
          <span style={{ fontSize: 11, color: isOverdue ? 'var(--danger)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 3 }}>
            <Clock size={11} />
            {isOverdue ? 'Overdue' : format(parseISO(task.due_date), 'MMM d')}
          </span>
        )}
      </div>
    </Link>
  )
}

export default function DashboardPage() {
  const { user, isAdmin } = useAuth()
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => dashboardApi.get().then(r => r.data),
    refetchInterval: 60_000,
  })

  if (isLoading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 400 }}>
      <div className="spinner" style={{ width: 36, height: 36 }} />
    </div>
  )

  const { overview, myTasks, overdueTasks, statusDistribution, priorityDistribution, recentActivity, completionTrend, teamStats, upcomingDeadlines } = data

  const statusData = statusDistribution.map(s => ({ name: s.status.replace('_', ' '), value: s.count, color: STATUS_COLORS[s.status] }))
  const priorityData = priorityDistribution.map(p => ({ name: p.priority, value: p.count, color: PRIORITY_COLORS[p.priority] }))

  const completionPercent = overview.total_tasks > 0
    ? Math.round((overview.completed_tasks / overview.total_tasks) * 100)
    : 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.5 }}>
          Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {user.name.split(' ')[0]} 👋
        </h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: 4 }}>{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
      </div>

      {/* Stats grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
        <StatCard icon={FolderKanban} label="Active Projects" value={overview.active_projects} color="var(--accent)" sub={`${overview.total_projects} total`} />
        <StatCard icon={CheckSquare} label="Tasks Done" value={overview.completed_tasks} color="var(--success)" sub={`${completionPercent}% completion rate`} />
        <StatCard icon={TrendingUp} label="In Progress" value={overview.in_progress_tasks} color="var(--info)" sub="actively worked on" />
        <StatCard icon={AlertTriangle} label="Overdue Tasks" value={overview.overdue_tasks} color="var(--danger)" sub="need attention" />
      </div>

      {/* Main content */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {/* My Tasks */}
        <div className="card" style={{ gridColumn: myTasks.length === 0 ? 'span 2' : undefined }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700 }}>My Tasks</h2>
            <Link to="/projects" className="btn btn-ghost btn-sm">View all <ArrowRight size={12} /></Link>
          </div>
          {myTasks.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px' }}>
              <CheckSquare size={32} />
              <p>No tasks assigned to you</p>
            </div>
          ) : (
            myTasks.slice(0, 6).map(task => <TaskRow key={task.id} task={task} />)
          )}
        </div>

        {/* Status distribution */}
        <div className="card">
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Task Status</h2>
          {statusData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={statusData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" paddingAngle={3}>
                    {statusData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {statusData.map(s => (
                  <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: s.color }} />
                    <span style={{ color: 'var(--text-secondary)' }}>{s.name}</span>
                    <span style={{ fontWeight: 600 }}>{s.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="empty-state" style={{ padding: '24px' }}><p>No task data yet</p></div>
          )}
        </div>

        {/* Completion trend */}
        <div className="card">
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Completions (7 days)</h2>
          {completionTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={completionTrend} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickFormatter={d => format(parseISO(d), 'MMM d')} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="completed" fill="var(--accent)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state" style={{ padding: '24px' }}><p>No completions in last 7 days</p></div>
          )}
        </div>

        {/* Upcoming deadlines */}
        <div className="card">
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Upcoming Deadlines</h2>
          {upcomingDeadlines.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px' }}><Clock size={28} /><p>No deadlines in next 7 days</p></div>
          ) : (
            upcomingDeadlines.map(task => (
              <Link key={task.id} to={`/projects/${task.project_id}/tasks/${task.id}`}
                style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderBottom: '1px solid var(--border)', textDecoration: 'none', color: 'inherit' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{task.title}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{task.project_name}</div>
                </div>
                <span style={{ fontSize: 11, color: 'var(--warning)', fontWeight: 600 }}>
                  {format(parseISO(task.due_date), 'MMM d')}
                </span>
              </Link>
            ))
          )}
        </div>

        {/* Overdue tasks */}
        {overdueTasks.length > 0 && (
          <div className="card" style={{ border: '1px solid rgba(239, 68, 68, 0.2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <AlertTriangle size={16} color="var(--danger)" />
              <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--danger)' }}>Overdue ({overdueTasks.length})</h2>
            </div>
            {overdueTasks.slice(0, 5).map(task => <TaskRow key={task.id} task={task} />)}
          </div>
        )}

        {/* Team stats (admin only) */}
        {isAdmin && teamStats.length > 0 && (
          <div className="card" style={{ gridColumn: 'span 2' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={16} color="var(--accent)" />
                <h2 style={{ fontSize: 16, fontWeight: 700 }}>Team Overview</h2>
              </div>
              <Link to="/team" className="btn btn-ghost btn-sm">Manage team <ArrowRight size={12} /></Link>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
              {teamStats.slice(0, 6).map(member => (
                <div key={member.id} style={{ background: 'var(--bg-elevated)', borderRadius: 10, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img src={member.avatar} alt={member.name} className="avatar avatar-sm" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{member.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{member.assigned_tasks} tasks · {member.completed_tasks} done</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent activity */}
        <div className="card" style={{ gridColumn: 'span 2' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <Activity size={16} color="var(--accent)" />
            <h2 style={{ fontSize: 16, fontWeight: 700 }}>Recent Activity</h2>
          </div>
          {recentActivity.length === 0 ? (
            <div className="empty-state" style={{ padding: '16px' }}><p>No recent activity</p></div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {recentActivity.map(a => (
                <div key={a.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                  <img src={a.user_avatar} alt={a.user_name} className="avatar avatar-sm" style={{ marginTop: 1 }} />
                  <div style={{ flex: 1 }}>
                    <span style={{ fontWeight: 600, fontSize: 13 }}>{a.user_name}</span>
                    <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}> {a.action.replace(/_/g, ' ')} </span>
                    {a.meta?.name && <span style={{ fontSize: 13, fontStyle: 'italic', color: 'var(--text-muted)' }}>"{a.meta.name}"</span>}
                    {a.meta?.title && <span style={{ fontSize: 13, fontStyle: 'italic', color: 'var(--text-muted)' }}>"{a.meta.title}"</span>}
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
                    {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
