import { useState } from 'react'
import {
  login,
  register,
  googleLogin,
  type AuthUser,
} from './services/authService'
import GoogleButton from './GoogleButton'
import ThemeToggle from './ThemeToggle'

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
  const [showPassword, setShowPassword] = useState(false)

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

  async function handleGoogle(credential: string) {
    if (submitting) return

    try {
      setSubmitting(true)
      setError('')

      const user = await googleLogin(credential)

      onLoggedIn(user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <ThemeToggle className="theme-toggle-floating" />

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
            <label htmlFor="auth-name">Name</label>
            <input
              id="auth-name"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Your name"
              autoComplete="name"
              required
            />
          </>
        )}

        <label htmlFor="auth-email">Email</label>
        <input
          id="auth-email"
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
        />

        <label htmlFor="auth-password">Password</label>
        <div className="password-field">
          <input
            id="auth-password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder={isRegister ? 'At least 8 characters' : 'Your password'}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            minLength={isRegister ? 8 : undefined}
            required
          />

          <button
            type="button"
            className="password-toggle"
            onClick={() => setShowPassword(prev => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>

        {error && (
          <p key={error} className="auth-error" role="alert">
            {error}
          </p>
        )}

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

        <div className="auth-divider">
          <span>or</span>
        </div>

        <div className="google-button-wrap">
          <GoogleButton onCredential={handleGoogle} onError={setError} />
        </div>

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