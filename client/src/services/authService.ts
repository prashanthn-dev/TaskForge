const API = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api'

const TOKEN_KEY = 'taskforge_token'
const USER_KEY = 'taskforge_user'

export type AuthUser = {
  id: number
  name: string
  email: string
}

export class UnauthorizedError extends Error {
  constructor() {
    super('Please log in again')
    this.name = 'UnauthorizedError'
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function getStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY)
  if (!raw) return null

  try {
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

function saveSession(token: string, user: AuthUser) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

async function sendAuth(
  path: 'login' | 'register' | 'google',
  body: Record<string, string>
): Promise<AuthUser> {
  const response = await fetch(`${API}/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data.message ?? 'Something went wrong')
  }

  saveSession(data.token, data.user)

  return data.user as AuthUser
}

export function login(email: string, password: string) {
  return sendAuth('login', { email, password })
}

export function register(name: string, email: string, password: string) {
  return sendAuth('register', { name, email, password })
}

export function googleLogin(accessToken: string) {
  return sendAuth('google', { accessToken })
}