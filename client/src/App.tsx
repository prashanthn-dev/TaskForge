import { useEffect, useState } from 'react'
import { getTasks, createTask, updateTask, deleteTask, editTask, type Task } from './services/taskService'
import './App.css'
import ThemeToggle from './ThemeToggle'
import LoginPage from './LoginPage'
import { getStoredUser, clearSession, UnauthorizedError, type AuthUser } from './services/authService'
function formatDueDate(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number)

  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function isOverdue(iso: string, status: Task['status']) {
  if (status === 'COMPLETED') return false

  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

  return iso.slice(0, 10) < today
}
const PRIORITY_LABELS: Record<Task['priority'], string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
}
function App() {
  const [user, setUser] = useState<AuthUser | null>(getStoredUser())
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [createError, setCreateError] = useState('')
  const [statusError, setStatusError] = useState('')
  const [creating, setCreating] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
    const [dueDate, setDueDate] = useState('')
  const [editDueDate, setEditDueDate] = useState('')
    const [priority, setPriority] = useState<Task['priority']>('MEDIUM')
  const [editPriority, setEditPriority] = useState<Task['priority']>('MEDIUM')
  const [statusFilter, setStatusFilter] = useState<'ALL' | Task['status']>('ALL')
  const [search, setSearch] = useState('')
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editError, setEditError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
        if (!user) return
    async function loadTasks() {
      try {
        setLoading(true)
        setError('')

        const data = await getTasks()
        setTasks(data)
      } catch (error) {
        if (error instanceof UnauthorizedError) return handleLogout()
        console.error('Error loading tasks:', error)
        setError('Failed to load tasks. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    loadTasks()
  }, [user])

  const completed = tasks.filter(task => task.status === 'COMPLETED').length
  const pending = tasks.filter(task => task.status === 'PENDING').length
  const inProgress = tasks.filter(task => task.status === 'IN_PROGRESS').length
    const searchText = search.trim().toLowerCase()

  const visibleTasks = tasks.filter(task => {
    const matchesStatus = statusFilter === 'ALL' || task.status === statusFilter

    const matchesSearch =
      !searchText ||
      task.title.toLowerCase().includes(searchText) ||
      (task.description ?? '').toLowerCase().includes(searchText)

    return matchesStatus && matchesSearch
  })

  async function addTask(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (!title.trim() || creating) return

    try {
      setCreating(true)
      setCreateError('')

                 const createdTask = await createTask(title, description, dueDate, priority)
      setTasks(prev => [createdTask, ...prev])
      setTitle('')
      setDescription('')
      setDueDate('')
            setPriority('MEDIUM')
      setShowForm(false)
    } catch (error) {
      if (error instanceof UnauthorizedError) return handleLogout()
      console.error('Error creating task:', error)
      setCreateError('Failed to create task. Please try again.')
    } finally {
      setCreating(false)
    }
  }

  async function handleStatusChange(taskId: number, status: Task['status']) {
    try {
      setStatusError('')

      const updatedTask = await updateTask(taskId, status)

      setTasks(prev =>
        prev.map(task => (task.id === taskId ? updatedTask : task))
      )
    } catch (error) {
      if (error instanceof UnauthorizedError) return handleLogout()
      console.error('Error updating task status:', error)
      setStatusError('Could not update the task status. Please try again.')
    }
  }
  async function handleDelete(taskId: number) {
    if (!window.confirm('Delete this task? This cannot be undone.')) return

    try {
      setStatusError('')

      await deleteTask(taskId)

      setTasks(prev => prev.filter(task => task.id !== taskId))
    } catch (error) {
      if (error instanceof UnauthorizedError) return handleLogout()
      console.error('Error deleting task:', error)
      setStatusError('Could not delete the task. Please try again.')
    }
  }
    function openEdit(task: Task) {
    setEditingTask(task)
    setEditTitle(task.title)
    setEditDescription(task.description ?? '')
    setEditDueDate(task.dueDate ? task.dueDate.slice(0, 10) : '')
        setEditPriority(task.priority)
    setEditError('')
  }

  function closeEdit() {
    setEditingTask(null)
    setEditError('')
  }

  async function saveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (!editingTask || !editTitle.trim() || saving) return

    try {
      setSaving(true)
      setEditError('')

                 const updatedTask = await editTask(
        editingTask.id,
        editTitle,
        editDescription,
        editDueDate,
        editPriority
      )

      setTasks(prev =>
        prev.map(task => (task.id === updatedTask.id ? updatedTask : task))
      )
      closeEdit()
    } catch (error) {
      if (error instanceof UnauthorizedError) return handleLogout()
      console.error('Error saving task:', error)
      setEditError('Could not save changes. Please try again.')
    } finally {
      setSaving(false)
    }
  }
  function closeForm() {
    setShowForm(false)
    setCreateError('')
  }
    function handleLogout() {
    clearSession()
    setTasks([])
    setUser(null)
  }
  if (!user) {
    return <LoginPage onLoggedIn={setUser} />
  }
  const initials =
    user.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0].toUpperCase())
      .join('') || 'U'

  const firstName = user.name.split(' ')[0]

  const hour = new Date().getHours()
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  return (
   
    <div className="app-layout">

      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">T</span>
          <span>TaskForge</span>
        </div>

        <p className="nav-label">WORKSPACE</p>

        <nav className="navigation">
          <a className="nav-item active" href="#">
            <span>▦</span> Dashboard
          </a>

          <a className="nav-item" href="#tasks">
            <span>☷</span> My Tasks
          </a>

          <a className="nav-item" href="#">
            <span>◷</span> Activity
          </a>
        </nav>
         
        <div className="sidebar-bottom">
          <div className="profile">
                        <div className="avatar">{initials}</div>
            <div>
                        <button
            type="button"
            className="logout-button"
            onClick={handleLogout}
          >
            Log out
          </button>
              <strong>{user.name}</strong>
              <small>{user.email}</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">

        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace /</span>
            <strong> Dashboard</strong>
          </div>

                    <div className="topbar-actions">
            <ThemeToggle />

            <button
              className="primary-button"
              onClick={() => setShowForm(true)}
            >
              + Create Task
            </button>
          </div>
          
          
        </header>

        <section className="dashboard">

          <div className="welcome">
            <div>
              <p className="eyebrow">YOUR WORKSPACE</p>
                            <h1>{greeting}, {firstName} 👋</h1>
              <p>Here's what's happening with your tasks today.</p>
            </div>
          </div>

          <div className="stats-grid">

            <div className="stat-card">
              <span className="stat-icon purple">▦</span>
              <p>Total Tasks</p>
              <h2>{tasks.length}</h2>
              <small>Tasks in your workspace</small>
            </div>

            <div className="stat-card">
              <span className="stat-icon orange">◷</span>
              <p>In Progress</p>
              <h2>{inProgress}</h2>
              <small>Currently being worked on</small>
            </div>

            <div className="stat-card">
              <span className="stat-icon green">✓</span>
              <p>Completed</p>
              <h2>{completed}</h2>
              <small>Successfully finished</small>
            </div>

            <div className="stat-card">
              <span className="stat-icon blue">☷</span>
              <p>Pending</p>
              <h2>{pending}</h2>
              <small>Waiting to be started</small>
            </div>

          </div>

          <section className="tasks-section" id="tasks">
            <div className="section-heading">
              <div>
                <h2>Recent Tasks</h2>
                <p>Manage and track your tasks</p>
              </div>

              <span className="task-count">
                {tasks.length} tasks
              </span>
            </div>
            <div className="filter-bar">
              <input
                className="search-input"
                type="search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search tasks..."
                aria-label="Search tasks"
              />

              <div className="filter-chips">
                {([
                  ['ALL', 'All'],
                  ['PENDING', 'Pending'],
                  ['IN_PROGRESS', 'In Progress'],
                  ['COMPLETED', 'Completed'],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={`filter-chip ${statusFilter === value ? 'active' : ''}`}
                    onClick={() => setStatusFilter(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="task-list">
              {loading && (
                <p className="empty-state">Loading tasks...</p>
              )}

              {error && (
                <p className="empty-state">{error}</p>
              )}

              {statusError && (
                <p className="error-message">{statusError}</p>
              )}

                            {visibleTasks.map(task => (
                <div className="task-row" key={task.id}>
                  <div className="task-details">
                                        <div className="task-title-row">
                      <h3>{task.title}</h3>
                      <span
                        className={`priority-badge ${task.priority.toLowerCase()}`}
                      >
                        {PRIORITY_LABELS[task.priority]}
                      </span>
                    </div>
                    <p>{task.description}</p>
                                        {task.dueDate && (
                      <span
                        className={`due-date ${
                          isOverdue(task.dueDate, task.status) ? 'overdue' : ''
                        }`}
                      >
                        {isOverdue(task.dueDate, task.status)
                          ? 'Overdue · '
                          : 'Due '}
                        {formatDueDate(task.dueDate)}
                      </span>
                    )}
                  </div>

                                   <div className="task-actions">
                    <select
                      className={`status ${task.status.toLowerCase()}`}
                      value={task.status}
                      onChange={e =>
                        handleStatusChange(
                          task.id,
                          e.target.value as Task['status']
                        )
                      }
                    >
                      <option value="PENDING">Pending</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="COMPLETED">Completed</option>
                    </select>
                    <button
                      type="button"
                      className="edit-button"
                      onClick={() => openEdit(task)}
                      aria-label={`Edit ${task.title}`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="delete-button"
                      onClick={() => handleDelete(task.id)}
                      aria-label={`Delete ${task.title}`}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}

              {!loading && !error && tasks.length === 0 && (
                <p className="empty-state">
                  No tasks yet. Create your first task!
                </p>
              )}
                            {!loading &&
                !error &&
                tasks.length > 0 &&
                visibleTasks.length === 0 && (
                  <p className="empty-state">No tasks match your search.</p>
                )}

            </div>
          </section>

        </section>
      </main>

      {showForm && (
        <div className="modal-overlay">
          <form className="task-form" onSubmit={addTask}>
            <h2>Create New Task</h2>

            <label>Task Title</label>
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Enter task title"
              required
            />

            <label>Description</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Describe your task"
            />
            <label>Due date (optional)</label>
            <input
              type="date"
              value={dueDate}
              onChange={e => setDueDate(e.target.value)}
            />
                        <label>Priority</label>
            <select
              className="form-select"
              value={priority}
              onChange={e => setPriority(e.target.value as Task['priority'])}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </select>
            {createError && (
              <p className="error-message">{createError}</p>
            )}

            <div className="form-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={closeForm}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="primary-button"
                disabled={creating}
              >
                {creating ? 'Creating...' : 'Create Task'}
              </button>
            </div>
          </form>
        </div>
      )}
      {editingTask && (
        <div className="modal-overlay">
          <form className="task-form" onSubmit={saveEdit}>
            <h2>Edit Task</h2>

            <label>Task Title</label>
            <input
              value={editTitle}
              onChange={e => setEditTitle(e.target.value)}
              placeholder="Enter task title"
              required
            />

            <label>Description</label>
            <textarea
              value={editDescription}
              onChange={e => setEditDescription(e.target.value)}
              placeholder="Describe your task"
            />
            <label>Due date (optional)</label>
            <input
              type="date"
              value={editDueDate}
              onChange={e => setEditDueDate(e.target.value)}
            />
                        <label>Priority</label>
            <select
              className="form-select"
              value={editPriority}
              onChange={e =>
                setEditPriority(e.target.value as Task['priority'])
              }
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </select>
            {editError && (
              <p className="error-message">{editError}</p>
            )}

            <div className="form-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={closeEdit}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="primary-button"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default App