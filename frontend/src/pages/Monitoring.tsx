import { useState, useEffect } from 'react'

interface Patient {
  id: string
  name_display: string
  email: string
  phone: string | null
}

interface UnmatchedSession {
  id: string
  summary: string
  start_at: string
  end_at: string
}

interface Notification {
  type: string
  status: string
  scheduled_for: string
  sent_at: string | null
  error_text: string | null
}

interface PatientSession {
  id: string
  summary: string
  start_at: string
  end_at: string
  status: string
  notifications: Notification[]
}

interface MonthlySession {
  id: string
  summary: string
  start_at: string
  end_at: string
}

interface SyncResult {
  success: boolean
  calendar?: { sessionsProcessed: number }
  reminders?: { notificationsCreated: number }
  emails?: { emailsSent: number; emailsFailed: number }
}

function formatDateTime(dateStr: string): string {
  const date = new Date(dateStr)
  return new Intl.DateTimeFormat('he-IL', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Jerusalem',
  }).format(date)
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  return new Intl.DateTimeFormat('he-IL', {
    dateStyle: 'short',
    timeZone: 'Asia/Jerusalem',
  }).format(date)
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr)
  return new Intl.DateTimeFormat('he-IL', {
    timeStyle: 'short',
    timeZone: 'Asia/Jerusalem',
  }).format(date)
}

function Monitoring() {
  const [unmatchedSessions, setUnmatchedSessions] = useState<UnmatchedSession[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [searchResults, setSearchResults] = useState<Patient[]>([])
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null)
  const [patientSessions, setPatientSessions] = useState<PatientSession[]>([])
  const [monthlySessions, setMonthlySessions] = useState<MonthlySession[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sendingEmail, setSendingEmail] = useState(false)
  const [emailResult, setEmailResult] = useState<string | null>(null)

  const fetchUnmatchedSessions = async () => {
    try {
      const res = await fetch('/api/sessions/unmatched')
      const data = await res.json()
      setUnmatchedSessions(data)
    } catch (err) {
      console.error('Failed to fetch unmatched sessions:', err)
    }
  }

  useEffect(() => {
    const init = async () => {
      await fetchUnmatchedSessions()
      setLoading(false)
    }
    init()
  }, [])

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      setSearchResults([])
      return
    }

    try {
      const res = await fetch(`/api/patients/search?q=${encodeURIComponent(searchTerm)}`)
      const data = await res.json()
      setSearchResults(data)
      setSelectedPatient(null)
      setPatientSessions([])
      setMonthlySessions([])
    } catch (err) {
      setError('Failed to search patients')
    }
  }

  const handleSelectPatient = async (patient: Patient) => {
    setSelectedPatient(patient)

    try {
      const [sessionsRes, monthlyRes] = await Promise.all([
        fetch(`/api/sessions/patient/${patient.id}`),
        fetch(`/api/sessions/patient/${patient.id}/monthly`),
      ])
      const sessionsData = await sessionsRes.json()
      const monthlyData = await monthlyRes.json()
      setPatientSessions(sessionsData)
      setMonthlySessions(monthlyData)
    } catch (err) {
      setError('Failed to fetch patient sessions')
    }
  }

  const handleSync = async () => {
    setSyncing(true)
    setSyncResult(null)

    try {
      const res = await fetch('/api/sync/all', { method: 'POST' })
      const data = await res.json()
      setSyncResult(data)
      await fetchUnmatchedSessions()

      // Refresh patient sessions if one is selected
      if (selectedPatient) {
        const [sessionsRes, monthlyRes] = await Promise.all([
          fetch(`/api/sessions/patient/${selectedPatient.id}`),
          fetch(`/api/sessions/patient/${selectedPatient.id}/monthly`),
        ])
        setPatientSessions(await sessionsRes.json())
        setMonthlySessions(await monthlyRes.json())
      }
    } catch (err) {
      setError('Failed to sync')
    } finally {
      setSyncing(false)
    }
  }

  const handleSendMonthlyEmail = async () => {
    if (!selectedPatient) return
    setSendingEmail(true)
    setEmailResult(null)

    try {
      const res = await fetch(`/api/sessions/patient/${selectedPatient.id}/monthly/email`, { method: 'POST' })
      const data = await res.json()
      if (data.status === 'skipped') {
        setEmailResult('No sessions this month — email not sent.')
      } else if (data.success) {
        setEmailResult('Monthly summary email sent successfully!')
      } else {
        setError(data.error || 'Failed to send email')
      }
    } catch (err) {
      setError('Failed to send monthly email')
    } finally {
      setSendingEmail(false)
    }
  }

  const getStatusBadge = (status: string) => {
    const colors: Record<string, { bg: string; text: string }> = {
      pending: { bg: '#fff3e0', text: '#e65100' },
      sent: { bg: '#e8f5e9', text: '#2e7d32' },
      failed: { bg: '#ffebee', text: '#c62828' },
    }
    const color = colors[status] || { bg: '#f5f5f5', text: '#666' }

    return (
      <span
        style={{
          padding: '0.25rem 0.5rem',
          borderRadius: '4px',
          fontSize: '0.75rem',
          fontWeight: 500,
          background: color.bg,
          color: color.text,
        }}
      >
        {status}
      </span>
    )
  }

  if (loading) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
        <div className="spinner" style={{ margin: '0 auto' }}></div>
        <p style={{ marginTop: '1rem', color: '#666' }}>Loading...</p>
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2 style={{ margin: 0 }}>Monitoring</h2>
        <button
          className="btn btn-primary"
          onClick={handleSync}
          disabled={syncing}
        >
          {syncing ? (
            <>
              <div className="spinner" style={{ width: 16, height: 16 }}></div>
              Syncing...
            </>
          ) : (
            'Sync Now'
          )}
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
          {error}
          <button
            onClick={() => setError(null)}
            style={{ float: 'right', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem' }}
          >
            ×
          </button>
        </div>
      )}

      {syncResult && (
        <div className="alert alert-success" style={{ marginBottom: '1rem', position: 'relative' }}>
          <strong>Sync completed!</strong>
          <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.25rem' }}>
            <li>Calendar: {syncResult.calendar?.sessionsProcessed || 0} sessions processed</li>
            <li>Reminders: {syncResult.reminders?.notificationsCreated || 0} notifications created</li>
            <li>Emails: {syncResult.emails?.emailsSent || 0} sent, {syncResult.emails?.emailsFailed || 0} failed</li>
          </ul>
          <button
            onClick={() => setSyncResult(null)}
            style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem' }}
          >
            ×
          </button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
        {/* Left Column - Search */}
        <div>
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ marginBottom: '1rem' }}>Search Patients</h3>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="Search by name, email, or phone..."
                style={{
                  flex: 1,
                  padding: '0.75rem',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '1rem',
                }}
              />
              <button className="btn btn-primary" onClick={handleSearch}>
                Search
              </button>
            </div>

            {searchResults.length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                {searchResults.map((patient) => (
                  <div
                    key={patient.id}
                    onClick={() => handleSelectPatient(patient)}
                    style={{
                      padding: '0.75rem',
                      borderBottom: '1px solid #eee',
                      cursor: 'pointer',
                      background: selectedPatient?.id === patient.id ? '#e3f2fd' : 'transparent',
                    }}
                  >
                    <div style={{ fontWeight: 500 }}>{patient.name_display}</div>
                    <div style={{ fontSize: '0.875rem', color: '#666' }}>{patient.email}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Patient Sessions */}
          {selectedPatient && (
            <div className="card">
              <h3 style={{ marginBottom: '1rem' }}>
                Sessions for {selectedPatient.name_display}
              </h3>
              {patientSessions.length === 0 ? (
                <p style={{ color: '#666' }}>No upcoming sessions</p>
              ) : (
                <div>
                  {patientSessions.map((session) => (
                    <div
                      key={session.id}
                      style={{
                        padding: '1rem',
                        borderBottom: '1px solid #eee',
                      }}
                    >
                      <div style={{ fontWeight: 500, marginBottom: '0.5rem' }}>
                        {session.summary || 'Untitled Session'}
                      </div>
                      <div style={{ fontSize: '0.875rem', color: '#666', marginBottom: '0.5rem' }}>
                        {formatDateTime(session.start_at)}
                      </div>
                      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                        {session.notifications.length === 0 ? (
                          <span style={{ fontSize: '0.875rem', color: '#999' }}>
                            No reminders scheduled yet
                          </span>
                        ) : (
                          session.notifications.map((notif, idx) => (
                            <div
                              key={idx}
                              style={{
                                fontSize: '0.875rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                              }}
                              title={notif.error_text || undefined}
                            >
                              <span>{notif.type === 'reminder_24h' ? '24h' : '2h'}:</span>
                              {getStatusBadge(notif.status)}
                              {notif.sent_at && (
                                <span style={{ color: '#666', fontSize: '0.75rem' }}>
                                  ({formatDateTime(notif.sent_at)})
                                </span>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Monthly Sessions */}
          {selectedPatient && (
            <div className="card" style={{ marginTop: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ margin: 0 }}>Sessions (This Month)</h3>
                {monthlySessions.length > 0 && (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      className="btn"
                      onClick={handleSendMonthlyEmail}
                      disabled={sendingEmail}
                      style={{ fontSize: '0.875rem', padding: '0.4rem 0.75rem', background: '#e3f2fd', color: '#1565c0', border: 'none', cursor: 'pointer', borderRadius: '4px' }}
                    >
                      {sendingEmail ? 'Sending...' : 'Send Monthly Email'}
                    </button>
                    <a
                      href={`/api/sessions/patient/${selectedPatient.id}/monthly/export`}
                      className="btn"
                      style={{ fontSize: '0.875rem', padding: '0.4rem 0.75rem', textDecoration: 'none', background: '#e8f5e9', color: '#2e7d32' }}
                    >
                      Download Excel
                    </a>
                  </div>
                )}
              </div>
              {emailResult && (
                <div className="alert alert-success" style={{ marginBottom: '1rem', fontSize: '0.875rem' }}>
                  {emailResult}
                </div>
              )}
              {monthlySessions.length === 0 ? (
                <p style={{ color: '#666' }}>No sessions this month</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #eee', textAlign: 'left' }}>
                      <th style={{ padding: '0.5rem' }}>Date</th>
                      <th style={{ padding: '0.5rem' }}>Start</th>
                      <th style={{ padding: '0.5rem' }}>End</th>
                      <th style={{ padding: '0.5rem' }}>Summary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlySessions.map((session) => (
                      <tr key={session.id} style={{ borderBottom: '1px solid #eee' }}>
                        <td style={{ padding: '0.5rem' }}>{formatDate(session.start_at)}</td>
                        <td style={{ padding: '0.5rem' }}>{formatTime(session.start_at)}</td>
                        <td style={{ padding: '0.5rem' }}>{formatTime(session.end_at)}</td>
                        <td style={{ padding: '0.5rem' }}>{session.summary || 'Untitled'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>

        {/* Right Column - Unmatched Sessions */}
        <div className="card">
          <h3 style={{ marginBottom: '1rem' }}>
            Unmatched Sessions
            <span
              style={{
                marginLeft: '0.5rem',
                background: unmatchedSessions.length > 0 ? '#ffebee' : '#e8f5e9',
                color: unmatchedSessions.length > 0 ? '#c62828' : '#2e7d32',
                padding: '0.25rem 0.5rem',
                borderRadius: '12px',
                fontSize: '0.875rem',
              }}
            >
              {unmatchedSessions.length}
            </span>
          </h3>
          <p style={{ fontSize: '0.875rem', color: '#666', marginBottom: '1rem' }}>
            These calendar events could not be matched to any patient. Add the patient with the matching name to link them.
          </p>
          {unmatchedSessions.length === 0 ? (
            <p style={{ color: '#4caf50', textAlign: 'center', padding: '2rem' }}>
              All sessions are matched!
            </p>
          ) : (
            <div>
              {unmatchedSessions.map((session) => (
                <div
                  key={session.id}
                  style={{
                    padding: '0.75rem',
                    borderBottom: '1px solid #eee',
                    background: '#fff8e1',
                  }}
                >
                  <div style={{ fontWeight: 500 }}>{session.summary || 'No title'}</div>
                  <div style={{ fontSize: '0.875rem', color: '#666' }}>
                    {formatDateTime(session.start_at)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Monitoring
