import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { tasksApi, projectsApi } from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { format, parseISO, isPast, formatDistanceToNow } from 'date-fns'
import {
  ArrowLeft, Edit, Trash2, Clock, User, Tag, Flag,
  MessageSquare, Send, X, CheckSquare, AlertTriangle
} from 'lucide-react'
import toast from 'react-hot-toast'
import TaskModal from '../components/tasks/TaskModal'

const STATUS_LABELS = { todo: 'To Do', in_progress: 'In Progress', review: 'Review', done: 'Done', cancelled: 'Cancelled' }

export default function TaskDetailPage() {
  const { projectId, taskId } = useParams()
  const { user, isAdmin } = useAuth()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [showEdit, setShowEdit] = useState(false)
  const [comment, setComment] = useState('')

  const { data: task, isLoading } = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => tasksApi.get(projectId, taskId).then(r => r.data.task),
  })

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId).then(r => r.data.project),
  })

  const updateMutation = useMutation({
    mutationFn: (data) => tasksApi.update(projectId, taskId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['task', taskId] })
      qc.invalidateQueries({ queryKey: ['tasks', projectId] })
    },
    onError: () => toast.error('Failed to update task'),
  })

  const deleteMutation = useMutation({
    mutationFn: () => tasksApi.delete(projectId, taskId),
    onSuccess: () => { toast.success('Task deleted'); navigate(`/projects/${projectId}`) },
    onError: () => toast.error('Failed to delete task'),
  })

  const commentMutation = useMutation({
    mutationFn: (content) => tasksApi.addComment(projectId, taskId, { content }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['task', taskId] })
      setComment('')
      toast.success('Comment added')
    },
    onError: () => toast.error('Failed to add comment'),
  })

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId) => tasksApi.deleteComment(projectId, taskId, commentId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['task', taskId] }),
  })

  if (isLoading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" style={{ width: 36, height: 36 }} /></div>
  if (!task) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Task not found</div>

  const isOverdue = task.due_date && isPast(parseISO(task.due_date)) && !['done', 'cancelled'].includes(task.status)
  const members = project?.members || []
  const myRole = members.find(m => m.id === user.id)?.role
  const canManage = isAdmin || ['owner', 'admin'].includes(myRole) || task.created_by === user.id || task.assignee_id === user.id

  const handleStatusChange = (status) => updateMutation.mutate({ status })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 900 }}>
      {/* Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-muted)' }}>
        <Link to="/projects" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>Projects</Link>
        <span>/</span>
        <Link to={`/projects/${projectId}`} style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>{project?.name || 'Project'}</Link>
        <span>/</span>
        <span style={{ color: 'var(--text-secondary)' }}>Task</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 24, alignItems: 'start' }}>
        {/* Left column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Header */}
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span className={`badge badge-${task.status}`}>{STATUS_LABELS[task.status]}</span>
                <span className={`badge badge-${task.priority}`}>{task.priority}</span>
                {isOverdue && <span className="badge badge-cancelled" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><AlertTriangle size={10} />Overdue</span>}
              </div>
              {canManage && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => setShowEdit(true)}><Edit size={13} />Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => confirm('Delete this task?') && deleteMutation.mutate()}>
                    <Trash2 size={13} />
                  </button>
                </div>
              )}
            </div>

            <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.3, lineHeight: 1.3, marginBottom: 12 }}>{task.title}</h1>

            {task.description ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{task.description}</p>
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: 14, fontStyle: 'italic' }}>No description added</p>
            )}

            {task.tags?.length > 0 && (
              <div style={{ display: 'flex', gap: 6, marginTop: 16, flexWrap: 'wrap' }}>
                {task.tags.map(tag => <span key={tag} className="tag">{tag}</span>)}
              </div>
            )}
          </div>

          {/* Status changer */}
          <div className="card">
            <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 }}>Change Status</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {Object.entries(STATUS_LABELS).map(([key, label]) => (
                <button
                  key={key}
                  className={`btn btn-sm ${task.status === key ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => handleStatusChange(key)}
                  disabled={updateMutation.isPending}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Comments */}
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
              <MessageSquare size={16} color="var(--accent)" />
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>Comments ({task.comments?.length || 0})</h3>
            </div>

            {/* Comment form */}
            <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
              <img src={user.avatar} alt={user.name} className="avatar avatar-md" style={{ marginTop: 2 }} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <textarea
                  className="textarea"
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                  placeholder="Add a comment..."
                  rows={3}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => comment.trim() && commentMutation.mutate(comment.trim())}
                    disabled={!comment.trim() || commentMutation.isPending}
                  >
                    {commentMutation.isPending ? <div className="spinner" style={{ width: 14, height: 14 }} /> : <><Send size={13} /> Comment</>}
                  </button>
                </div>
              </div>
            </div>

            {/* Comments list */}
            {task.comments?.length === 0 && (
              <div className="empty-state" style={{ padding: '16px' }}>
                <MessageSquare size={24} />
                <p>No comments yet — be the first!</p>
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {task.comments?.map(c => (
                <div key={c.id} style={{ display: 'flex', gap: 10, padding: '12px 0', borderTop: '1px solid var(--border)' }}>
                  <img src={c.user_avatar} alt={c.user_name} className="avatar avatar-sm" style={{ marginTop: 2 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontWeight: 600, fontSize: 13 }}>{c.user_name}</span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}</span>
                      {(c.user_id === user.id || isAdmin) && (
                        <button className="btn btn-icon btn-ghost btn-sm" style={{ marginLeft: 'auto', color: 'var(--danger)' }} onClick={() => deleteCommentMutation.mutate(c.id)}>
                          <X size={12} />
                        </button>
                      )}
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{c.content}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right sidebar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 16 }}>Details</h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Assignee */}
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, fontWeight: 600 }}>Assignee</div>
                {task.assignee_name ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <img src={task.assignee_avatar} alt={task.assignee_name} className="avatar avatar-sm" />
                    <span style={{ fontSize: 13, fontWeight: 500 }}>{task.assignee_name}</span>
                  </div>
                ) : (
                  <span style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>Unassigned</span>
                )}
              </div>

              {/* Created by */}
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, fontWeight: 600 }}>Created by</div>
                <span style={{ fontSize: 13 }}>{task.creator_name}</span>
              </div>

              {/* Due date */}
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, fontWeight: 600 }}>Due Date</div>
                {task.due_date ? (
                  <span style={{ fontSize: 13, color: isOverdue ? 'var(--danger)' : 'var(--text-primary)', fontWeight: isOverdue ? 600 : 400 }}>
                    {isOverdue && '⚠ '}{format(parseISO(task.due_date), 'MMM d, yyyy')}
                  </span>
                ) : <span style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>No due date</span>}
              </div>

              {/* Time tracking */}
              {(task.estimated_hours || task.actual_hours) && (
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, fontWeight: 600 }}>Time Tracking</div>
                  <div style={{ fontSize: 13 }}>
                    {task.actual_hours && <span>{task.actual_hours}h logged</span>}
                    {task.estimated_hours && <span style={{ color: 'var(--text-muted)' }}> / {task.estimated_hours}h est.</span>}
                  </div>
                  {task.estimated_hours && task.actual_hours && (
                    <div className="progress-bar" style={{ marginTop: 6 }}>
                      <div className="progress-fill" style={{ width: `${Math.min((task.actual_hours / task.estimated_hours) * 100, 100)}%`, background: task.actual_hours > task.estimated_hours ? 'var(--danger)' : undefined }} />
                    </div>
                  )}
                </div>
              )}

              {/* Created at */}
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, fontWeight: 600 }}>Created</div>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{format(new Date(task.created_at), 'MMM d, yyyy')}</span>
              </div>

              {/* Updated at */}
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, fontWeight: 600 }}>Last Updated</div>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{formatDistanceToNow(new Date(task.updated_at), { addSuffix: true })}</span>
              </div>
            </div>
          </div>

          {/* Log actual hours */}
          {(task.assignee_id === user.id || isAdmin) && (
            <div className="card">
              <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 }}>Log Hours</h3>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="0.5"
                  placeholder="Hours..."
                  defaultValue={task.actual_hours || ''}
                  id="actualHoursInput"
                />
                <button className="btn btn-secondary btn-sm" onClick={() => {
                  const val = parseFloat(document.getElementById('actualHoursInput').value)
                  if (!isNaN(val)) updateMutation.mutate({ actualHours: val })
                }}>Log</button>
              </div>
            </div>
          )}

          <Link to={`/projects/${projectId}`} className="btn btn-secondary" style={{ justifyContent: 'center' }}>
            <ArrowLeft size={14} /> Back to Board
          </Link>
        </div>
      </div>

      {showEdit && (
        <TaskModal
          projectId={projectId}
          task={task}
          members={members}
          onClose={() => setShowEdit(false)}
        />
      )}
    </div>
  )
}
