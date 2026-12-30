import { useEffect, useRef } from 'react'

type TokenResponse = { access_token?: string; error?: string }

type TokenClient = {
  requestAccessToken: (options?: { prompt?: string }) => void
}

type GoogleOAuth = {
  initTokenClient: (config: {
    client_id: string
    scope: string
    callback: (response: TokenResponse) => void
    error_callback?: (error: { type?: string }) => void
  }) => TokenClient
}

declare global {
  interface Window {
    google?: { accounts: { oauth2: GoogleOAuth } }
  }
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as
  | string
  | undefined

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client'

type GoogleButtonProps = {
  onCredential: (token: string) => void
  onError: (message: string) => void
}

function GoogleButton({ onCredential, onError }: GoogleButtonProps) {
  const clientRef = useRef<TokenClient | null>(null)
  const callbacks = useRef({ onCredential, onError })

  useEffect(() => {
    callbacks.current = { onCredential, onError }
  })

  // Load Google's script early so the click is instant
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || window.google?.accounts?.oauth2) return

    if (!document.querySelector(`script[src="${SCRIPT_SRC}"]`)) {
      const script = document.createElement('script')

      script.src = SCRIPT_SRC
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }
  }, [])

  function handleClick() {
    const oauth = window.google?.accounts?.oauth2

    if (!oauth) {
      callbacks.current.onError(
        'Google sign-in is still loading. Please try again in a moment'
      )
      return
    }

    if (!clientRef.current) {
      clientRef.current = oauth.initTokenClient({
        client_id: GOOGLE_CLIENT_ID as string,
        scope: 'openid email profile',
        callback: response => {
          if (response.access_token) {
            callbacks.current.onCredential(response.access_token)
          } else {
            callbacks.current.onError('Google sign-in failed. Please try again')
          }
        },
        error_callback: error => {
          if (error.type === 'popup_closed') return

          callbacks.current.onError(
            error.type === 'popup_failed_to_open'
              ? 'Your browser blocked the Google window. Please allow pop-ups and try again'
              : 'Google sign-in failed. Please try again'
          )
        },
      })
    }

    clientRef.current.requestAccessToken({ prompt: 'select_account' })
  }

  if (!GOOGLE_CLIENT_ID) {
    return (
      <p className="auth-hint">
        Google sign-in is not set up (missing VITE_GOOGLE_CLIENT_ID).
      </p>
    )
  }

  return (
    <button type="button" className="google-button" onClick={handleClick}>
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
      <span>Continue with Google</span>
    </button>
  )
}

export default GoogleButton