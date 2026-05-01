import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { projectsApi, tasksApi } from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { format, parseISO, isPast } from 'date-fns'
import {
  ArrowLeft, Plus, Users, Settings, Trash2, Edit,
  CheckSquare, Clock, AlertTriangle, Filter, LayoutGrid, List
} from 'lucide-react'
import toast from 'react-hot-toast'
import TaskModal from '../components/tasks/TaskModal'
import ProjectModal from '../components/projects/ProjectModal'
import MembersModal from '../components/projects/MembersModal'
import TaskCard from '../components/tasks/TaskCard'

const COLUMNS = [
  { id: 'todo', label: 'To Do', color: '#64748b' },
  { id: 'in_progress', label: 'In Progress', color: '#3b82f6' },
  { id: 'review', label: 'Review', color: '#a855f7' },
  { id: 'done', label: 'Done', color: '#10b981' },
]

export default function ProjectDetailPage() {
  const { projectId } = useParams()
  const { user, isAdmin } = useAuth()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [showTaskModal, setShowTaskModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showMembersModal, setShowMembersModal] = useState(false)
  const [viewMode, setViewMode] = useState('board')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterPriority, setFilterPriority] = useState('')
  const [search, setSearch] = useState('')

  const { data: projectData, isLoading: projLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId).then(r => r.data.project),
  })

  const { data: tasksData, isLoading: tasksLoading } = useQuery({
    queryKey: ['tasks', projectId, filterStatus, filterPriority, search],
    queryFn: () => tasksApi.list(projectId, { status: filterStatus || undefined, priority: filterPriority || undefined, search: search || undefined }).then(r => r.data.tasks),
    enabled: !!projectId,
  })

  const updateTaskMutation = useMutation({
    mutationFn: ({ taskId, data }) => tasksApi.update(projectId, taskId, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks', projectId] }),
  })

  const deleteProjectMutation = useMutation({
    mutationFn: () => projectsApi.delete(projectId),
    onSuccess: () => { toast.success('Project deleted'); navigate('/projects') },
    onError: () => toast.error('Failed to delete project'),
  })

  if (projLoading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" style={{ width: 36, height: 36 }} /></div>
  if (!projectData) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Project not found</div>

  const project = projectData
  const tasks = tasksData || []
  const stats = project.stats || {}
  const members = project.members || []

  const myRole = members.find(m => m.id === user.id)?.role
  const canManage = isAdmin || ['owner', 'admin'].includes(myRole)

  const getTasksByStatus = (status) => tasks.filter(t => t.status === status)
  const progress = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0

  const handleDragOver = (e) => e.preventDefault()
  const handleDrop = (e, status) => {
    const taskId = e.dataTransfer.getData('taskId')
    updateTaskMutation.mutate({ taskId, data: { status } })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Breadcrumb */}
      <div>
        <Link to="/projects" className="btn btn-ghost btn-sm" style={{ padding: '6px 0', marginBottom: 12 }}>
          <ArrowLeft size={14} /> Back to Projects
        </Link>

        {/* Project header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
              <span className={`badge badge-${project.status}`}>{project.status.replace('_', ' ')}</span>
              <span className={`badge badge-${project.priority}`}>{project.priority}</span>
              {project.deadline && (
                <span style={{ fontSize: 12, color: isPast(parseISO(project.deadline)) && project.status !== 'completed' ? 'var(--danger)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={12} />
                  Due {format(parseISO(project.deadline), 'MMM d, yyyy')}
                </span>
              )}
            </div>
            <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: -0.5 }}>{project.name}</h1>
            {project.description && <p style={{ color: 'var(--text-secondary)', marginTop: 4, fontSize: 14, maxWidth: 600 }}>{project.description}</p>}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => setShowMembersModal(true)}>
              <Users size={14} /> Members ({members.length})
            </button>
            {canManage && <>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowEditModal(true)}>
                <Edit size={14} /> Edit
              </button>
              {isAdmin && (
                <button className="btn btn-danger btn-sm" onClick={() => confirm('Delete this project?') && deleteProjectMutation.mutate()}>
                  <Trash2 size={14} />
                </button>
              )}
            </>}
            <button className="btn btn-primary btn-sm" onClick={() => setShowTaskModal(true)}>
              <Plus size={14} /> Add Task
            </button>
          </div>
        </div>

        {/* Stats row */}
        <div style={{ display: 'flex', gap: 20, marginTop: 20, flexWrap: 'wrap' }}>
          {[
            { label: 'Total', value: stats.total || 0, color: 'var(--text-secondary)' },
            { label: 'To Do', value: stats.todo || 0, color: '#64748b' },
            { label: 'In Progress', value: stats.in_progress || 0, color: '#3b82f6' },
            { label: 'Review', value: stats.review || 0, color: '#a855f7' },
            { label: 'Done', value: stats.done || 0, color: '#10b981' },
            { label: 'Overdue', value: stats.overdue || 0, color: 'var(--danger)' },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <span style={{ fontSize: 22, fontWeight: 800, color, letterSpacing: -1 }}>{value}</span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</span>
            </div>
          ))}
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 12, minWidth: 160 }}>
            <div className="progress-bar" style={{ flex: 1 }}>
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-light)' }}>{progress}%</span>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <input className="input" style={{ flex: 1, minWidth: 180 }} placeholder="Search tasks..." value={search} onChange={e => setSearch(e.target.value)} />
        <select className="select" style={{ width: 'auto', minWidth: 130 }} value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
          <option value="">All Priority</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <div style={{ display: 'flex', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', overflow: 'hidden' }}>
          <button className={`btn btn-sm ${viewMode === 'board' ? 'btn-primary' : 'btn-ghost'}`} style={{ borderRadius: 0 }} onClick={() => setViewMode('board')}><LayoutGrid size={14} /></button>
          <button className={`btn btn-sm ${viewMode === 'list' ? 'btn-primary' : 'btn-ghost'}`} style={{ borderRadius: 0 }} onClick={() => setViewMode('list')}><List size={14} /></button>
        </div>
      </div>

      {/* Board view */}
      {viewMode === 'board' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, overflowX: 'auto', minWidth: 0 }}>
          {COLUMNS.map(col => {
            const colTasks = getTasksByStatus(col.id)
            return (
              <div
                key={col.id}
                style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: 16, display: 'flex', flexDirection: 'column', gap: 12, minHeight: 200 }}
                onDragOver={handleDragOver}
                onDrop={e => handleDrop(e, col.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: col.color }} />
                  <span style={{ fontWeight: 700, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--text-secondary)' }}>{col.label}</span>
                  <span style={{ background: 'var(--bg-elevated)', borderRadius: 20, padding: '1px 8px', fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginLeft: 'auto' }}>{colTasks.length}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  {colTasks.map(task => (
                    <TaskCard key={task.id} task={task} projectId={projectId} draggable />
                  ))}
                </div>
                <button className="btn btn-ghost btn-sm" style={{ justifyContent: 'center', borderStyle: 'dashed', border: '1px dashed var(--border-light)' }} onClick={() => setShowTaskModal({ status: col.id })}>
                  <Plus size={13} /> Add task
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* List view */}
      {viewMode === 'list' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Task', 'Status', 'Priority', 'Assignee', 'Due Date', ''].map(h => (
                  <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tasks.length === 0 && (
                <tr><td colSpan={6} style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>No tasks found</td></tr>
              )}
              {tasks.map(task => {
                const isOverdue = task.due_date && isPast(parseISO(task.due_date)) && !['done', 'cancelled'].includes(task.status)
                return (
                  <tr key={task.id} style={{ borderBottom: '1px solid var(--border)', transition: 'var(--transition)' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <td style={{ padding: '12px 16px', maxWidth: 300 }}>
                      <Link to={`/projects/${projectId}/tasks/${task.id}`} style={{ textDecoration: 'none', color: 'var(--text-primary)', fontWeight: 500, fontSize: 14 }}>{task.title}</Link>
                    </td>
                    <td style={{ padding: '12px 16px' }}><span className={`badge badge-${task.status}`}>{task.status.replace('_', ' ')}</span></td>
                    <td style={{ padding: '12px 16px' }}><span className={`badge badge-${task.priority}`}>{task.priority}</span></td>
                    <td style={{ padding: '12px 16px' }}>
                      {task.assignee_name ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <img src={task.assignee_avatar} alt={task.assignee_name} className="avatar avatar-sm" />
                          <span style={{ fontSize: 13 }}>{task.assignee_name}</span>
                        </div>
                      ) : <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Unassigned</span>}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      {task.due_date ? (
                        <span style={{ fontSize: 12, color: isOverdue ? 'var(--danger)' : 'var(--text-muted)', fontWeight: isOverdue ? 600 : 400 }}>
                          {isOverdue ? '⚠ ' : ''}{format(parseISO(task.due_date), 'MMM d')}
                        </span>
                      ) : '—'}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <Link to={`/projects/${projectId}/tasks/${task.id}`} className="btn btn-ghost btn-sm" style={{ fontSize: 11 }}>View</Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {showTaskModal && (
        <TaskModal
          projectId={projectId}
          members={members}
          defaultStatus={showTaskModal?.status || 'todo'}
          onClose={() => setShowTaskModal(false)}
        />
      )}
      {showEditModal && <ProjectModal project={project} onClose={() => setShowEditModal(false)} />}
      {showMembersModal && <MembersModal project={project} onClose={() => setShowMembersModal(false)} />}
    </div>
  )
}
