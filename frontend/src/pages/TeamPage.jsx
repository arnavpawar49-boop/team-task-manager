import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { authApi } from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { Users, Shield, User, Crown } from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'

export default function TeamPage() {
  const { isAdmin } = useAuth()
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => authApi.getUsers().then(r => r.data.users),
  })

  const roleMutation = useMutation({
    mutationFn: ({ userId, role }) => authApi.updateUserRole(userId, role),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); toast.success('Role updated!') },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed to update role'),
  })

  const users = data || []
  const admins = users.filter(u => u.role === 'admin')
  const members = users.filter(u => u.role === 'member')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div>
        <h1 style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.5 }}>Team</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: 4 }}>{users.length} members in workspace</p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16 }}>
        {[
          { label: 'Total Members', value: users.length, icon: Users, color: 'var(--accent)' },
          { label: 'Admins', value: admins.length, icon: Shield, color: 'var(--warning)' },
          { label: 'Members', value: members.length, icon: User, color: 'var(--success)' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: `${color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon size={18} color={color} />
            </div>
            <div>
              <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: -1 }}>{value}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Users table */}
      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" style={{ width: 36, height: 36 }} /></div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={16} color="var(--accent)" />
            <h2 style={{ fontSize: 15, fontWeight: 700 }}>All Members</h2>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Member', 'Email', 'Role', ...(isAdmin ? ['Joined', 'Actions'] : [])].map(h => (
                  <th key={h} style={{ padding: '10px 20px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}
                  style={{ borderBottom: '1px solid var(--border)', transition: 'var(--transition)' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <td style={{ padding: '12px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <img src={u.avatar} alt={u.name} className="avatar avatar-md" />
                      <span style={{ fontWeight: 600, fontSize: 14 }}>{u.name}</span>
                    </div>
                  </td>
                  <td style={{ padding: '12px 20px', fontSize: 13, color: 'var(--text-secondary)' }}>{u.email}</td>
                  <td style={{ padding: '12px 20px' }}>
                    <span className={`badge badge-${u.role}`}>
                      {u.role === 'admin' ? <Shield size={10} /> : <User size={10} />}
                      {u.role}
                    </span>
                  </td>
                  {isAdmin && (
                    <>
                      <td style={{ padding: '12px 20px', fontSize: 12, color: 'var(--text-muted)' }}>
                        {u.created_at ? format(new Date(u.created_at), 'MMM d, yyyy') : '—'}
                      </td>
                      <td style={{ padding: '12px 20px' }}>
                        <select
                          className="select"
                          style={{ width: 120, padding: '5px 8px', fontSize: 12 }}
                          value={u.role}
                          onChange={e => roleMutation.mutate({ userId: u.id, role: e.target.value })}
                        >
                          <option value="member">Member</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
