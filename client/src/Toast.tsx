import { useCallback, useEffect, useRef, useState } from 'react'

export type ToastType = 'success' | 'error' | 'info'

export type ToastOptions = {
  type?: ToastType
  duration?: number
  actionLabel?: string
  onAction?: () => void
}

type ToastItem = {
  id: number
  message: string
  type: ToastType
  duration: number
  actionLabel?: string
  onAction?: () => void
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const dismissToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(toast => toast.id !== id))
  }, [])

  const showToast = useCallback(
    (message: string, options: ToastOptions = {}) => {
      const id = nextId.current++

      const toast: ToastItem = {
        id,
        message,
        type: options.type ?? 'info',
        duration: options.duration ?? 4000,
        actionLabel: options.actionLabel,
        onAction: options.onAction,
      }

      // Keep at most 4 toasts on screen
      setToasts(prev => [...prev.slice(-3), toast])
    },
    []
  )

  return { toasts, showToast, dismissToast }
}

function ToastIcon({ type }: { type: ToastType }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }

  if (type === 'success') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="10" />
        <path d="M8 12.5l2.7 2.7L16 9.5" />
      </svg>
    )
  }

  if (type === 'error') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12.5" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    )
  }

  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="11" x2="12" y2="16" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  )
}

function ToastView({
  toast,
  onDismiss,
}: {
  toast: ToastItem
  onDismiss: () => void
}) {
  const dismissRef = useRef(onDismiss)

  useEffect(() => {
    dismissRef.current = onDismiss
  })

  useEffect(() => {
    const timer = window.setTimeout(() => dismissRef.current(), toast.duration)

    return () => window.clearTimeout(timer)
  }, [toast.duration])

  return (
    <div
      className={`toast ${toast.type}`}
      role={toast.type === 'error' ? 'alert' : 'status'}
    >
      <span className="toast-icon">
        <ToastIcon type={toast.type} />
      </span>

      <span className="toast-message">{toast.message}</span>

      {toast.actionLabel && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            toast.onAction?.()
            onDismiss()
          }}
        >
          {toast.actionLabel}
        </button>
      )}

      <button
        type="button"
        className="toast-close"
        aria-label="Dismiss notification"
        onClick={onDismiss}
      >
        ×
      </button>

      <span
        className="toast-progress"
        style={{ animationDuration: `${toast.duration}ms` }}
      />
    </div>
  )
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[]
  onDismiss: (id: number) => void
}) {
  return (
    <div className="toast-region" aria-live="polite" aria-label="Notifications">
      {toasts.map(toast => (
        <ToastView
          key={toast.id}
          toast={toast}
          onDismiss={() => onDismiss(toast.id)}
        />
      ))}
    </div>
  )
}