import { useState } from 'react'

import { fetchBackendJson } from '../../shared/backend'
import {
  DEFAULT_BACKEND_URL,
  HARDCODED_EXTENSION_PASSWORD,
  HARDCODED_EXTENSION_USERS,
} from '../../shared/constants'
import { saveAuthSession } from '../../shared/storage'
import type { LoginRequest, LoginResult } from '../../shared/types'

interface LoginPanelProps {
  onLoginSuccess: () => void
}

const DEFAULT_CREDENTIALS: LoginRequest = {
  userId: HARDCODED_EXTENSION_USERS[0],
  password: HARDCODED_EXTENSION_PASSWORD,
}

export default function LoginPanel({
  onLoginSuccess,
}: LoginPanelProps) {
  const [credentials, setCredentials] = useState<LoginRequest>(DEFAULT_CREDENTIALS)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleLogin = async () => {
    setSubmitting(true)
    setError('')

    try {
      const result = await fetchBackendJson<LoginResult>(DEFAULT_BACKEND_URL, '/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      })

      await saveAuthSession(result.token, result.userId)
      onLoginSuccess()
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Unable to sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <section className="hero-card">
        <div className="hero-topline">
          <p className="eyebrow">VC Dialer AI</p>
          <span className="health-pill idle">Login Required</span>
        </div>
        <h1>Sign in before the extension starts working</h1>
        <p className="subtitle">
          This local build is protected by a temporary hardcoded backend login while we wire the
          rest of the auth flow.
        </p>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Backend Login</h2>
            <p className="panel-copy">Use the temporary credentials below to unlock the extension.</p>
          </div>
        </div>

        <label className="field">
          <span>FastAPI base URL</span>
          <input
            value={DEFAULT_BACKEND_URL}
            readOnly
          />
        </label>

        <label className="field">
          <span>User ID</span>
          <select
            value={credentials.userId}
            onChange={(event) =>
              setCredentials((current) => ({ ...current, userId: event.target.value }))
            }
          >
            {HARDCODED_EXTENSION_USERS.map((userId) => (
              <option key={userId} value={userId}>{userId}</option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Password</span>
          <input
            type="password"
            value={credentials.password}
            onChange={(event) =>
              setCredentials((current) => ({ ...current, password: event.target.value }))
            }
            placeholder={HARDCODED_EXTENSION_PASSWORD}
          />
        </label>

        <div className="action-row">
          <button type="button" className="primary" onClick={handleLogin} disabled={submitting}>
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>
        </div>

        <p className="microcopy">Users: {HARDCODED_EXTENSION_USERS.join(', ')} | Password: {HARDCODED_EXTENSION_PASSWORD}</p>
        {error ? <p className="status-line error">{error}</p> : null}
      </section>
    </>
  )
}
