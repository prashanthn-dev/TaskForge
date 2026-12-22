import { useState } from 'react'
import { login, register, type AuthUser } from './services/authService'

type LoginPageProps = {
  onLoggedIn: (user: AuthUser) => void
}

function LoginPage({ onLoggedIn }: LoginPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const isRegister = mode === 'register'

  function switchMode() {
    setMode(isRegister ? 'login' : 'register')
    setError('')
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (submitting) return

    try {
      setSubmitting(true)
      setError('')

      const user = isRegister
        ? await register(name, email, password)
        : await login(email, password)

      onLoggedIn(user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="brand auth-brand">
          <span className="brand-icon">T</span>
          <span>TaskForge</span>
        </div>

        <h2>{isRegister ? 'Create your account' : 'Welcome back'}</h2>
        <p className="auth-subtitle">
          {isRegister
            ? 'Sign up to start organizing your tasks.'
            : 'Log in to see your tasks.'}
        </p>

        {isRegister && (
          <>
            <label>Name</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Your name"
              autoComplete="name"
              required
            />
          </>
        )}

        <label>Email</label>
        <input
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
        />

        <label>Password</label>
        <input
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          placeholder={isRegister ? 'At least 8 characters' : 'Your password'}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          minLength={isRegister ? 8 : undefined}
          required
        />

        {error && <p className="error-message">{error}</p>}

        <button
          type="submit"
          className="primary-button auth-submit"
          disabled={submitting}
        >
          {submitting
            ? 'Please wait...'
            : isRegister
              ? 'Create Account'
              : 'Log In'}
        </button>

        <p className="auth-switch">
          {isRegister ? 'Already have an account?' : 'New to TaskForge?'}{' '}
          <button type="button" className="link-button" onClick={switchMode}>
            {isRegister ? 'Log in' : 'Create an account'}
          </button>
        </p>
      </form>
    </div>
  )
}

export default LoginPage