import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { authApi } from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { User, Lock, Save, Shield } from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'

export default function ProfilePage() {
  const { user, updateUser } = useAuth()
  const [nameForm, setNameForm] = useState({ name: user?.name || '' })
  const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })

  const profileMutation = useMutation({
    mutationFn: (data) => authApi.updateProfile(data),
    onSuccess: ({ data }) => { updateUser(data.user); toast.success('Profile updated!') },
    onError: (err) => toast.error(err.response?.data?.error || 'Update failed'),
  })

  const passwordMutation = useMutation({
    mutationFn: (data) => authApi.updateProfile(data),
    onSuccess: () => { setPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' }); toast.success('Password changed!') },
    onError: (err) => toast.error(err.response?.data?.error || 'Password change failed'),
  })

  const handleNameSave = (e) => {
    e.preventDefault()
    if (!nameForm.name.trim()) return
    profileMutation.mutate({ name: nameForm.name.trim() })
  }

  const handlePasswordSave = (e) => {
    e.preventDefault()
    if (passForm.newPassword !== passForm.confirmPassword) { toast.error('Passwords do not match'); return }
    if (passForm.newPassword.length < 6) { toast.error('Password must be at least 6 characters'); return }
    passwordMutation.mutate({ currentPassword: passForm.currentPassword, newPassword: passForm.newPassword })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 640 }}>
      <div>
        <h1 style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.5 }}>Profile</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: 4 }}>Manage your account settings</p>
      </div>

      {/* Profile overview */}
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <img src={user?.avatar} alt={user?.name} className="avatar avatar-xl" style={{ border: '3px solid var(--accent)', boxShadow: '0 0 20px var(--accent-glow)' }} />
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 800 }}>{user?.name}</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 2 }}>{user?.email}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
            <span className={`badge badge-${user?.role}`}>
              {user?.role === 'admin' ? <Shield size={10} /> : <User size={10} />}
              {user?.role}
            </span>
            {user?.created_at && (
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Member since {format(new Date(user.created_at), 'MMM yyyy')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Update name */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
          <User size={16} color="var(--accent)" />
          <h2 style={{ fontSize: 16, fontWeight: 700 }}>Personal Information</h2>
        </div>
        <form onSubmit={handleNameSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-group">
            <label className="label">Display Name</label>
            <input className="input" value={nameForm.name} onChange={e => setNameForm({ name: e.target.value })} placeholder="Your full name" required />
          </div>
          <div className="form-group">
            <label className="label">Email Address</label>
            <input className="input" value={user?.email} disabled style={{ opacity: 0.6, cursor: 'not-allowed' }} />
            <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Email cannot be changed</p>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn btn-primary" type="submit" disabled={profileMutation.isPending}>
              {profileMutation.isPending ? <div className="spinner" /> : <><Save size={14} /> Save Changes</>}
            </button>
          </div>
        </form>
      </div>

      {/* Change password */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
          <Lock size={16} color="var(--accent)" />
          <h2 style={{ fontSize: 16, fontWeight: 700 }}>Change Password</h2>
        </div>
        <form onSubmit={handlePasswordSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-group">
            <label className="label">Current Password</label>
            <input className="input" type="password" value={passForm.currentPassword} onChange={e => setPassForm(f => ({ ...f, currentPassword: e.target.value }))} placeholder="Your current password" required />
          </div>
          <div className="form-group">
            <label className="label">New Password</label>
            <input className="input" type="password" value={passForm.newPassword} onChange={e => setPassForm(f => ({ ...f, newPassword: e.target.value }))} placeholder="Min. 6 characters" required />
          </div>
          <div className="form-group">
            <label className="label">Confirm New Password</label>
            <input className="input" type="password" value={passForm.confirmPassword} onChange={e => setPassForm(f => ({ ...f, confirmPassword: e.target.value }))} placeholder="Repeat new password" required />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn btn-primary" type="submit" disabled={passwordMutation.isPending}>
              {passwordMutation.isPending ? <div className="spinner" /> : <><Lock size={14} /> Change Password</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
