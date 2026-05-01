import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { projectsApi } from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { format, isPast, parseISO } from 'date-fns'
import { Plus, FolderKanban, Users, CheckSquare, AlertTriangle, Search, Filter, Trash2, Edit, ArrowRight } from 'lucide-react'
import toast from 'react-hot-toast'
import ProjectModal from '../components/projects/ProjectModal'

export default function ProjectsPage() {
  const { isAdmin } = useAuth()
  const qc = useQueryClient()
  const [showModal, setShowModal] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  const { data, isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list().then(r => r.data.projects),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => projectsApi.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['projects'] }); toast.success('Project deleted') },
    onError: () => toast.error('Failed to delete project'),
  })

  const projects = (data || []).filter(p => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase())
    const matchFilter = filter === 'all' || p.status === filter
    return matchSearch && matchFilter
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.5 }}>Projects</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: 4 }}>{data?.length || 0} projects</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={16} /> New Project
        </button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
          <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search projects..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select className="select" value={filter} onChange={e => setFilter(e.target.value)} style={{ width: 'auto', minWidth: 140 }}>
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="on_hold">On Hold</option>
          <option value="completed">Completed</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Projects grid */}
      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" style={{ width: 36, height: 36 }} /></div>
      ) : projects.length === 0 ? (
        <div className="empty-state" style={{ marginTop: 40 }}>
          <FolderKanban size={48} />
          <h3>No projects found</h3>
          <p>{search || filter !== 'all' ? 'Try adjusting your filters' : 'Create your first project to get started'}</p>
          {!search && filter === 'all' && <button className="btn btn-primary" onClick={() => setShowModal(true)}><Plus size={14} /> Create Project</button>}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
          {projects.map(project => (
            <ProjectCard key={project.id} project={project} isAdmin={isAdmin} onDelete={() => {
              if (confirm(`Delete "${project.name}"? This cannot be undone.`)) {
                deleteMutation.mutate(project.id)
              }
            }} />
          ))}
        </div>
      )}

      {showModal && <ProjectModal onClose={() => setShowModal(false)} />}
    </div>
  )
}

function ProjectCard({ project, isAdmin, onDelete }) {
  const progress = project.task_count > 0 ? Math.round((project.completed_tasks / project.task_count) * 100) : 0
  const isOverdue = project.deadline && isPast(parseISO(project.deadline)) && project.status !== 'completed'

  return (
    <div className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 16, cursor: 'pointer', transition: 'var(--transition)' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
            <span className={`badge badge-${project.status}`}>{project.status.replace('_', ' ')}</span>
            <span className={`badge badge-${project.priority}`}>{project.priority}</span>
            {isOverdue && <span className="badge badge-cancelled">Overdue</span>}
          </div>
          <Link to={`/projects/${project.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.3, marginBottom: 4 }}>{project.name}</h3>
          </Link>
          {project.description && (
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{project.description}</p>
          )}
        </div>
        {isAdmin && (
          <button className="btn btn-icon btn-ghost btn-sm" onClick={onDelete} style={{ color: 'var(--danger)', flexShrink: 0 }}>
            <Trash2 size={14} />
          </button>
        )}
      </div>

      {/* Progress */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
          <span>{project.completed_tasks} / {project.task_count} tasks</span>
          <span style={{ fontWeight: 600 }}>{progress}%</span>
        </div>
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {/* Footer */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text-muted)', fontSize: 12 }}>
            <Users size={12} />
            <span>{project.member_count}</span>
          </div>
          {project.overdue_tasks > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--danger)', fontSize: 12 }}>
              <AlertTriangle size={12} />
              <span>{project.overdue_tasks} overdue</span>
            </div>
          )}
          {project.deadline && (
            <span style={{ fontSize: 11, color: isOverdue ? 'var(--danger)' : 'var(--text-muted)' }}>
              Due {format(parseISO(project.deadline), 'MMM d')}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <img src={project.owner_avatar} alt={project.owner_name} className="avatar avatar-sm" title={project.owner_name} />
        </div>
      </div>

      <Link to={`/projects/${project.id}`} className="btn btn-secondary btn-sm" style={{ justifyContent: 'center' }}>
        Open Project <ArrowRight size={13} />
      </Link>
    </div>
  )
}
