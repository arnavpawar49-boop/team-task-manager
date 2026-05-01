import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, X, FolderKanban, CheckSquare, ArrowRight } from 'lucide-react'
import { dashboardApi } from '../../utils/api'
import { useDebounce } from '../../hooks/useDebounce'

export default function GlobalSearch({ onClose }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const debouncedQuery = useDebounce(query, 300)
  const inputRef = useRef(null)
  const navigate = useNavigate()

  useEffect(() => { inputRef.current?.focus() }, [])

  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.length < 2) { setResults([]); return }
    setLoading(true)
    dashboardApi.search(debouncedQuery)
      .then(({ data }) => setResults(data.results))
      .finally(() => setLoading(false))
  }, [debouncedQuery])

  const handleSelect = (result) => {
    if (result.type === 'project') navigate(`/projects/${result.id}`)
    else navigate(`/projects/${result.project_id}/tasks/${result.id}`)
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-xl)', width: '100%', maxWidth: 560, overflow: 'hidden', boxShadow: 'var(--shadow)' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
          <Search size={18} color="var(--text-muted)" />
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search projects and tasks..."
            style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: 16, fontFamily: 'inherit' }}
          />
          {loading && <div className="spinner" />}
          <button className="btn btn-icon btn-ghost btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        <div style={{ maxHeight: 400, overflowY: 'auto', padding: results.length ? '8px' : '0' }}>
          {results.length === 0 && query.length >= 2 && !loading && (
            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 14 }}>No results found</div>
          )}
          {results.length === 0 && query.length < 2 && (
            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 14 }}>
              Type at least 2 characters to search
            </div>
          )}
          {results.map(result => (
            <button
              key={result.id}
              onClick={() => handleSelect(result)}
              style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-primary)', transition: 'var(--transition)', textAlign: 'left' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              {result.type === 'project'
                ? <FolderKanban size={16} color="var(--accent)" />
                : <CheckSquare size={16} color="var(--success)" />
              }
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{result.name || result.title}</div>
                {result.project_name && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{result.project_name}</div>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className={`badge badge-${result.status}`}>{result.status?.replace('_', ' ')}</span>
                <ArrowRight size={14} color="var(--text-muted)" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
