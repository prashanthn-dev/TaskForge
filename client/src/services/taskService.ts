import { getToken, UnauthorizedError } from './authService'

const API_URL = `${import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api'}/tasks`

export type Task = {
  id: number
  title: string
  description: string | null
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED'
  priority: 'LOW' | 'MEDIUM' | 'HIGH'
  dueDate: string | null
}

async function request(url: string, options: RequestInit = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken() ?? ''}`,
    },
  })

  if (response.status === 401) {
    throw new UnauthorizedError()
  }

  return response
}

export async function getTasks(): Promise<Task[]> {
  const response = await request(API_URL)

  if (!response.ok) {
    throw new Error('Failed to fetch tasks')
  }

  const data = await response.json()

  return data.tasks
}

export async function createTask(
  title: string,
  description: string,
  dueDate: string,
  priority: Task['priority']
): Promise<Task> {
  const response = await request(API_URL, {
    method: 'POST',
    body: JSON.stringify({
      title,
      description,
      dueDate: dueDate === '' ? null : dueDate,
      priority,
    }),
  })

  if (!response.ok) {
    throw new Error('Failed to create task')
  }

  const data = await response.json()

  return data.task
}

export async function updateTask(
  id: number,
  status: Task['status']
): Promise<Task> {
  const response = await request(`${API_URL}/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  })

  if (!response.ok) {
    throw new Error('Failed to update task')
  }

  const data = await response.json()

  return data.task
}

export async function editTask(
  id: number,
  title: string,
  description: string,
  dueDate: string,
  priority: Task['priority']
): Promise<Task> {
  const response = await request(`${API_URL}/${id}`, {
    method: 'PUT',
    body: JSON.stringify({
      title,
      description: description.trim() === '' ? null : description,
      dueDate: dueDate === '' ? null : dueDate,
      priority,
    }),
  })

  if (!response.ok) {
    throw new Error('Failed to edit task')
  }

  const data = await response.json()

  return data.task
}

export async function deleteTask(id: number): Promise<void> {
  const response = await request(`${API_URL}/${id}`, {
    method: 'DELETE',
  })

  if (!response.ok) {
    throw new Error('Failed to delete task')
  }
}