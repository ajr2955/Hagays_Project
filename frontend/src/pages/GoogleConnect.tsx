import { useState, useEffect } from 'react'

interface GoogleConnectProps {
  onSuccess: () => void
}

function GoogleConnect({ onSuccess }: GoogleConnectProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Listen for messages from the OAuth popup
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'GOOGLE_AUTH_SUCCESS') {
        setLoading(false)
        setError(null)
        onSuccess()
      } else if (event.data?.type === 'GOOGLE_AUTH_ERROR') {
        setLoading(false)
        setError(event.data.error || 'Authentication failed')
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [onSuccess])

  const handleConnect = async () => {
    setLoading(true)
    setError(null)

    try {
      // Get the OAuth URL from the backend
      const res = await fetch('/api/auth/google/url')
      const data = await res.json()

      if (!data.url) {
        throw new Error('Failed to get authentication URL')
      }

      // Calculate popup position (center of screen)
      const width = 500
      const height = 600
      const left = window.screenX + (window.outerWidth - width) / 2
      const top = window.screenY + (window.outerHeight - height) / 2

      // Open OAuth in a popup
      const popup = window.open(
        data.url,
        'google-auth',
        `width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no`
      )

      // Check if popup was blocked
      if (!popup) {
        setError('Popup was blocked. Please allow popups for this site and try again.')
        setLoading(false)
        return
      }

      // Monitor popup closure (in case user closes it manually)
      const checkPopup = setInterval(() => {
        if (popup.closed) {
          clearInterval(checkPopup)
          // Give a moment for the message to arrive
          setTimeout(() => {
            setLoading(false)
          }, 500)
        }
      }, 500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start authentication')
      setLoading(false)
    }
  }

  return (
    <div className="app" style={{ justifyContent: 'center', alignItems: 'center', padding: '2rem' }}>
      <div className="card" style={{ maxWidth: 500, width: '100%', textAlign: 'center' }}>
        <div style={{ marginBottom: '2rem' }}>
          <svg
            width="80"
            height="80"
            viewBox="0 0 48 48"
            style={{ marginBottom: '1rem' }}
          >
            <path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"/>
            <path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"/>
            <path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"/>
            <path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z"/>
          </svg>
          <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem', color: '#2c3e50' }}>
            Connect to Google
          </h1>
          <p style={{ color: '#666', fontSize: '1rem' }}>
            Connect your Google account to enable calendar sync and email reminders.
          </p>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1.5rem', textAlign: 'left' }}>
            {error}
          </div>
        )}

        <button
          className="btn btn-google"
          onClick={handleConnect}
          disabled={loading}
          style={{ width: '100%', justifyContent: 'center', fontSize: '1rem', padding: '1rem' }}
        >
          {loading ? (
            <>
              <div className="spinner"></div>
              Connecting...
            </>
          ) : (
            <>
              <svg width="20" height="20" viewBox="0 0 48 48">
                <path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"/>
                <path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"/>
                <path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"/>
                <path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z"/>
              </svg>
              Sign in with Google
            </>
          )}
        </button>

        <div style={{ marginTop: '2rem', fontSize: '0.875rem', color: '#888' }}>
          <p style={{ marginBottom: '0.5rem' }}>This will request access to:</p>
          <ul style={{ textAlign: 'left', paddingLeft: '1.5rem' }}>
            <li>View your Google Calendar events</li>
            <li>Send emails on your behalf</li>
          </ul>
        </div>
      </div>
    </div>
  )
}

export default GoogleConnect
