import { useState, useEffect } from 'react'

interface Patient {
  id: string
  name_display: string
  email: string
  phone: string | null
  hourly_rate: number | null
  is_active: boolean
}

interface PatientForm {
  name_display: string
  email: string
  phone: string
  hourly_rate: string
}

const emptyForm: PatientForm = {
  name_display: '',
  email: '',
  phone: '',
  hourly_rate: '',
}

function Patients() {
  const [patients, setPatients] = useState<Patient[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null)
  const [form, setForm] = useState<PatientForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [sendingBulkEmail, setSendingBulkEmail] = useState(false)
  const [bulkEmailResult, setBulkEmailResult] = useState<string | null>(null)

  const fetchPatients = async () => {
    try {
      const res = await fetch('/api/patients')
      const data = await res.json()
      setPatients(data)
      setError(null)
    } catch (err) {
      setError('Failed to load patients')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPatients()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const payload = {
        name_display: form.name_display,
        email: form.email,
        phone: form.phone || null,
        hourly_rate: form.hourly_rate ? parseFloat(form.hourly_rate) : null,
      }

      const url = editingPatient
        ? `/api/patients/${editingPatient.id}`
        : '/api/patients'
      const method = editingPatient ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        throw new Error('Failed to save patient')
      }

      setShowForm(false)
      setEditingPatient(null)
      setForm(emptyForm)
      fetchPatients()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save patient')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (patient: Patient) => {
    setEditingPatient(patient)
    setForm({
      name_display: patient.name_display,
      email: patient.email,
      phone: patient.phone || '',
      hourly_rate: patient.hourly_rate?.toString() || '',
    })
    setShowForm(true)
  }

  const handleDeactivate = async (patient: Patient) => {
    if (!confirm(`Are you sure you want to deactivate ${patient.name_display}?`)) {
      return
    }

    try {
      const res = await fetch(`/api/patients/${patient.id}/deactivate`, {
        method: 'PATCH',
      })

      if (!res.ok) {
        throw new Error('Failed to deactivate patient')
      }

      fetchPatients()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to deactivate patient')
    }
  }

  const handleCancel = () => {
    setShowForm(false)
    setEditingPatient(null)
    setForm(emptyForm)
  }

  const handleBulkEmail = async () => {
    if (!confirm('Are you sure you want to send monthly summary emails to all patients with sessions this month?')) {
      return
    }

    setSendingBulkEmail(true)
    setBulkEmailResult(null)

    try {
      const res = await fetch('/api/sessions/monthly/email-all', { method: 'POST' })
      const data = await res.json()
      if (data.success) {
        setBulkEmailResult(`Sent: ${data.sentCount}, Skipped: ${data.skippedCount}, Failed: ${data.failedCount}`)
      } else {
        setError(data.error || 'Failed to send bulk emails')
      }
    } catch (err) {
      setError('Failed to send bulk emails')
    } finally {
      setSendingBulkEmail(false)
    }
  }

  if (loading) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
        <div className="spinner" style={{ margin: '0 auto' }}></div>
        <p style={{ marginTop: '1rem', color: '#666' }}>Loading patients...</p>
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2 style={{ margin: 0 }}>Patients</h2>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            className="btn"
            onClick={handleBulkEmail}
            disabled={sendingBulkEmail}
            style={{ fontSize: '0.875rem', padding: '0.5rem 1rem', background: '#e3f2fd', color: '#1565c0', border: 'none', cursor: 'pointer', borderRadius: '4px' }}
          >
            {sendingBulkEmail ? 'Sending...' : 'Send Monthly Emails (All Patients)'}
          </button>
          <a
            href="/api/sessions/monthly/export-all"
            className="btn"
            style={{ fontSize: '0.875rem', padding: '0.5rem 1rem', textDecoration: 'none', background: '#e8f5e9', color: '#2e7d32' }}
          >
            Download Monthly Excel (All Patients)
          </a>
          <button
            className="btn btn-primary"
            onClick={() => setShowForm(true)}
            disabled={showForm}
          >
            + Add Patient
          </button>
        </div>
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

      {bulkEmailResult && (
        <div className="alert alert-success" style={{ marginBottom: '1rem' }}>
          {bulkEmailResult}
          <button
            onClick={() => setBulkEmailResult(null)}
            style={{ float: 'right', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem' }}
          >
            ×
          </button>
        </div>
      )}

      {showForm && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>
            {editingPatient ? 'Edit Patient' : 'Add New Patient'}
          </h3>
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
                  Name <span style={{ color: '#e53935' }}>*</span>
                </label>
                <input
                  type="text"
                  value={form.name_display}
                  onChange={(e) => setForm({ ...form, name_display: e.target.value })}
                  required
                  placeholder="e.g., Hali and Moshe"
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '1rem',
                  }}
                />
                <small style={{ color: '#666' }}>Must match the name in calendar events</small>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
                  Email <span style={{ color: '#e53935' }}>*</span>
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                  placeholder="patient@example.com"
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '1rem',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
                  Phone
                </label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="050-1234567"
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '1rem',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
                  Hourly Rate
                </label>
                <input
                  type="number"
                  value={form.hourly_rate}
                  onChange={(e) => setForm({ ...form, hourly_rate: e.target.value })}
                  placeholder="450"
                  min="0"
                  step="0.01"
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '1rem',
                  }}
                />
              </div>
            </div>
            <div style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingPatient ? 'Update Patient' : 'Add Patient'}
              </button>
              <button type="button" className="btn" onClick={handleCancel} style={{ background: '#eee' }}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        {patients.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#666', padding: '2rem' }}>
            No patients yet. Click "Add Patient" to create one.
          </p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #eee' }}>
                <th style={{ textAlign: 'left', padding: '0.75rem', color: '#666' }}>Name</th>
                <th style={{ textAlign: 'left', padding: '0.75rem', color: '#666' }}>Email</th>
                <th style={{ textAlign: 'left', padding: '0.75rem', color: '#666' }}>Phone</th>
                <th style={{ textAlign: 'left', padding: '0.75rem', color: '#666' }}>Hourly Rate</th>
                <th style={{ textAlign: 'center', padding: '0.75rem', color: '#666' }}>Active</th>
                <th style={{ textAlign: 'right', padding: '0.75rem', color: '#666' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {patients.map((patient) => (
                <tr
                  key={patient.id}
                  style={{
                    borderBottom: '1px solid #eee',
                    opacity: patient.is_active ? 1 : 0.5,
                  }}
                >
                  <td style={{ padding: '0.75rem', fontWeight: 500 }}>{patient.name_display}</td>
                  <td style={{ padding: '0.75rem' }}>{patient.email}</td>
                  <td style={{ padding: '0.75rem' }}>{patient.phone || '-'}</td>
                  <td style={{ padding: '0.75rem' }}>
                    {patient.hourly_rate ? `₪${patient.hourly_rate}` : '-'}
                  </td>
                  <td style={{ padding: '0.75rem', textAlign: 'center' }}>
                    {patient.is_active ? (
                      <span style={{ color: '#4caf50' }}>Yes</span>
                    ) : (
                      <span style={{ color: '#f44336' }}>No</span>
                    )}
                  </td>
                  <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                    <button
                      onClick={() => handleEdit(patient)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#1976d2',
                        cursor: 'pointer',
                        marginRight: '1rem',
                      }}
                    >
                      Edit
                    </button>
                    {patient.is_active && (
                      <button
                        onClick={() => handleDeactivate(patient)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#e53935',
                          cursor: 'pointer',
                        }}
                      >
                        Deactivate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

export default Patients
