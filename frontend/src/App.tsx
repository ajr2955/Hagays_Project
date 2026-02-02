import { Routes, Route, NavLink, Navigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import GoogleConnect from './pages/GoogleConnect'
import Patients from './pages/Patients'
import Monitoring from './pages/Monitoring'

interface AuthStatus {
  connected: boolean
  email: string | null
}

function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null)
  const [loading, setLoading] = useState(true)

  const checkAuthStatus = async () => {
    try {
      const res = await fetch('/api/auth/status')
      const data = await res.json()
      setAuthStatus(data)
    } catch (error) {
      setAuthStatus({ connected: false, email: null })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    checkAuthStatus()
  }, [])

  const handleAuthSuccess = () => {
    checkAuthStatus()
  }

  if (loading) {
    return (
      <div className="app" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div className="spinner" style={{ width: 40, height: 40 }}></div>
      </div>
    )
  }

  // If not connected, show the Google Connect screen
  if (!authStatus?.connected) {
    return <GoogleConnect onSuccess={handleAuthSuccess} />
  }

  return (
    <div className="app">
      <header className="header">
        <h1>Patient Reminder System</h1>
        <nav className="nav">
          <NavLink to="/patients" className={({ isActive }) => isActive ? 'active' : ''}>
            Patients
          </NavLink>
          <NavLink to="/monitoring" className={({ isActive }) => isActive ? 'active' : ''}>
            Monitoring
          </NavLink>
        </nav>
        <div className="connection-status">
          <span className="status-dot connected"></span>
          <span>{authStatus.email}</span>
        </div>
      </header>
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Navigate to="/patients" replace />} />
          <Route path="/patients" element={<Patients />} />
          <Route path="/monitoring" element={<Monitoring />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
