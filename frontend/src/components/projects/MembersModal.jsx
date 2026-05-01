import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { projectsApi, authApi } from '../../utils/api'
import { useAuth } from '../../context/AuthContext'
import { X, Users, UserPlus, Trash2, Crown, Shield, User } from 'lucide-react'
import toast from 'react-hot-toast'

const ROLE_ICONS = { owner: Crown, admin: Shield, member: User }
const ROLE_COLORS = { owner: 'var(--warning)', admin: 'var(--accent)', member: 'var(--text-muted)' }

export default function MembersModal({ project, onClose }) {
  const { user, isAdmin } = useAuth()
  const qc = useQueryClient()
  const [selectedUser, setSelectedUser] = useState('')
  const [role, setRole] = useState('member')

  const { data: allUsers } = useQuery({
    queryKey: ['users'],
    queryFn: () => authApi.getUsers().then(r => r.data.users),
  })

  const { data: projectData, refetch } = useQuery({
    queryKey: ['project', project.id],
    queryFn: () => projectsApi.get(project.id).then(r => r.data.project),
  })

  const members = projectData?.members || project.members || []
  const memberIds = new Set(members.map(m => m.id))
  const availableUsers = (allUsers || []).filter(u => !memberIds.has(u.id))

  const myRole = members.find(m => m.id === user.id)?.role
  const canManage = isAdmin || ['owner', 'admin'].includes(myRole)

  const addMutation = useMutation({
    mutationFn: () => projectsApi.addMember(project.id, { userId: selectedUser, role }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id] })
      refetch()
      setSelectedUser('')
      toast.success('Member added!')
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed to add member'),
  })

  const removeMutation = useMutation({
    mutationFn: (userId) => projectsApi.removeMember(project.id, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', project.id] })
      refetch()
      toast.success('Member removed')
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed to remove member'),
  })

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Users size={20} color="var(--accent)" />
            <h2 style={{ fontSize: 18, fontWeight: 700 }}>Team Members</h2>
            <span style={{ background: 'var(--bg-elevated)', borderRadius: 20, padding: '2px 10px', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>{members.length}</span>
          </div>
          <button className="btn btn-icon btn-ghost btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Add member */}
          {canManage && availableUsers.length > 0 && (
            <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--radius)', padding: 16 }}>
              <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>Add Member</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <select className="select" style={{ flex: 2, minWidth: 160 }} value={selectedUser} onChange={e => setSelectedUser(e.target.value)}>
                  <option value="">Select a user...</option>
                  {availableUsers.map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                  ))}
                </select>
                <select className="select" style={{ flex: 1, minWidth: 100 }} value={role} onChange={e => setRole(e.target.value)}>
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => selectedUser && addMutation.mutate()}
                  disabled={!selectedUser || addMutation.isPending}
                >
                  {addMutation.isPending ? <div className="spinner" style={{ width: 14, height: 14 }} /> : <><UserPlus size={13} /> Add</>}
                </button>
              </div>
            </div>
          )}

          {/* Members list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {members.map(member => {
              const RoleIcon = ROLE_ICONS[member.role] || User
              return (
                <div key={member.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 'var(--radius-sm)', transition: 'var(--transition)' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <img src={member.avatar} alt={member.name} className="avatar avatar-md" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{member.name} {member.id === user.id && <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(you)</span>}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{member.email}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <RoleIcon size={13} color={ROLE_COLORS[member.role]} />
                    <span style={{ fontSize: 12, fontWeight: 600, color: ROLE_COLORS[member.role], textTransform: 'capitalize' }}>{member.role}</span>
                  </div>
                  {canManage && member.role !== 'owner' && member.id !== user.id && (
                    <button
                      className="btn btn-icon btn-ghost btn-sm"
                      style={{ color: 'var(--danger)' }}
                      onClick={() => removeMutation.mutate(member.id)}
                      disabled={removeMutation.isPending}
                      title="Remove member"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}
