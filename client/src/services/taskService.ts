
const API_URL = `${import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api'}/tasks`

export type Task = {
  id: number
  title: string
  description: string | null
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED'
}

export async function getTasks(): Promise<Task[]> {
  const response = await fetch(API_URL)

  if (!response.ok) {
    throw new Error('Failed to fetch tasks')
  }

  const data = await response.json()

  return data.tasks
}

export async function createTask(
  title: string,
  description: string,
  userId: number
): Promise<Task> {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title,
      description,
      userId,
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
  const response = await fetch(`${API_URL}/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status }),
  })

  if (!response.ok) {
    throw new Error('Failed to update task')
  }

  const data = await response.json()

  return data.task
}
export async function deleteTask(id: number): Promise<void> {
  const response = await fetch(`${API_URL}/${id}`, {
    method: 'DELETE',
  })

  if (!response.ok) {
    throw new Error('Failed to delete task')
  }
}
export async function editTask(
  id: number,
  title: string,
  description: string
): Promise<Task> {
  const response = await fetch(`${API_URL}/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title,
      description: description.trim() === '' ? null : description,
    }),
  })

  if (!response.ok) {
    throw new Error('Failed to edit task')
  }

  const data = await response.json()

  return data.task
}