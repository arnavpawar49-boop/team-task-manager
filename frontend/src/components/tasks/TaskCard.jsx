import { Link } from 'react-router-dom'
import { format, parseISO, isPast } from 'date-fns'
import { Clock, MessageSquare, Tag } from 'lucide-react'

export default function TaskCard({ task, projectId, draggable }) {
  const isOverdue = task.due_date && isPast(parseISO(task.due_date)) && !['done', 'cancelled'].includes(task.status)

  const handleDragStart = (e) => {
    e.dataTransfer.setData('taskId', task.id)
  }

  return (
    <div
      draggable={draggable}
      onDragStart={handleDragStart}
      style={{
        background: 'var(--bg-card)',
        border: `1px solid ${isOverdue ? 'rgba(239,68,68,0.3)' : 'var(--border)'}`,
        borderRadius: 'var(--radius)',
        padding: '12px',
        cursor: draggable ? 'grab' : 'default',
        transition: 'var(--transition)',
        userSelect: 'none',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-light)'; e.currentTarget.style.transform = 'translateY(-1px)' }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = isOverdue ? 'rgba(239,68,68,0.3)' : 'var(--border)'; e.currentTarget.style.transform = 'none' }}
    >
      {/* Priority dot + badges */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
        <div style={{
          width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
          background: { low: '#10b981', medium: '#f59e0b', high: '#f87171', critical: '#ef4444' }[task.priority]
        }} />
        <span className={`badge badge-${task.priority}`} style={{ fontSize: 10 }}>{task.priority}</span>
        {task.tags?.length > 0 && task.tags.slice(0, 1).map(tag => (
          <span key={tag} className="tag" style={{ fontSize: 10 }}>{tag}</span>
        ))}
        {isOverdue && <span style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--danger)', fontWeight: 700 }}>OVERDUE</span>}
      </div>

      {/* Title */}
      <Link
        to={`/projects/${projectId}/tasks/${task.id}`}
        style={{ textDecoration: 'none', color: 'var(--text-primary)' }}
        onClick={e => e.stopPropagation()}
      >
        <p style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.4, marginBottom: 8, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {task.title}
        </p>
      </Link>

      {/* Footer */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {task.due_date && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, color: isOverdue ? 'var(--danger)' : 'var(--text-muted)' }}>
              <Clock size={10} />
              {format(parseISO(task.due_date), 'MMM d')}
            </span>
          )}
          {task.comment_count > 0 && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, color: 'var(--text-muted)' }}>
              <MessageSquare size={10} />
              {task.comment_count}
            </span>
          )}
        </div>
        {task.assignee_avatar && (
          <img src={task.assignee_avatar} alt={task.assignee_name} className="avatar avatar-sm" title={task.assignee_name} />
        )}
      </div>
    </div>
  )
}
