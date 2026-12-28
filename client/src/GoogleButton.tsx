import { useEffect, useRef } from 'react'

type GoogleCredentialResponse = { credential?: string }

type GoogleId = {
  initialize: (config: {
    client_id: string
    callback: (response: GoogleCredentialResponse) => void
  }) => void
  renderButton: (
    parent: HTMLElement,
    options: Record<string, unknown>
  ) => void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
  }
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as
  | string
  | undefined

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client'

type GoogleButtonProps = {
  onCredential: (credential: string) => void
  onError: (message: string) => void
}

function GoogleButton({ onCredential, onError }: GoogleButtonProps) {
  const buttonRef = useRef<HTMLDivElement>(null)
  const callbacks = useRef({ onCredential, onError })

  useEffect(() => {
    callbacks.current = { onCredential, onError }
  })

  useEffect(() => {
    const clientId = GOOGLE_CLIENT_ID
    if (!clientId) return

    function setup() {
      if (!window.google || !buttonRef.current) return

      window.google.accounts.id.initialize({
        client_id: clientId as string,
        callback: response => {
          if (response.credential) {
            callbacks.current.onCredential(response.credential)
          } else {
            callbacks.current.onError(
              'Google sign-in failed. Please try again'
            )
          }
        },
      })

      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        width: 320,
      })
    }

    if (window.google) {
      setup()
      return
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${SCRIPT_SRC}"]`
    )
    const script = existing ?? document.createElement('script')

    script.addEventListener('load', setup)

    if (!existing) {
      script.src = SCRIPT_SRC
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }

    return () => script.removeEventListener('load', setup)
  }, [])

  if (!GOOGLE_CLIENT_ID) {
    return (
      <p className="auth-hint">
        Google sign-in is not set up (missing VITE_GOOGLE_CLIENT_ID).
      </p>
    )
  }

  return <div ref={buttonRef} />
}

export default GoogleButton