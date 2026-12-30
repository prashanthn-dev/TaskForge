import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react'
import {
  getTasks,
  createTask,
  updateTask,
  deleteTask,
  editTask,
  type Task,
} from './services/taskService'
import {
  getStoredUser,
  clearSession,
  UnauthorizedError,
  type AuthUser,
} from './services/authService'
import LoginPage from './LoginPage'
import ThemeToggle from './ThemeToggle'
import { ToastContainer, useToasts } from './Toast'
import { ConfettiLayer, useConfetti } from './Confetti'
import './App.css'
import './polish.css'

// How long the "Undo" option stays available after deleting a task
const UNDO_MS = 6000

const PRIORITY_LABELS: Record<Task['priority'], string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
}

const STATUS_LABELS: Record<Task['status'], string> = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
}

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

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false

  const tag = target.tagName

  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  )
}

function originOf(element: HTMLElement) {
  const rect = element.getBoundingClientRect()

  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

function App() {
  const [user, setUser] = useState<AuthUser | null>(getStoredUser())
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [priority, setPriority] = useState<Task['priority']>('MEDIUM')

  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editDueDate, setEditDueDate] = useState('')
  const [editPriority, setEditPriority] = useState<Task['priority']>('MEDIUM')
  const [editError, setEditError] = useState('')
  const [saving, setSaving] = useState(false)

  const [statusFilter, setStatusFilter] = useState<'ALL' | Task['status']>('ALL')
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const searchRef = useRef<HTMLInputElement>(null)
  const pendingDeletes = useRef(
    new Map<number, { task: Task; timer: number }>()
  )

  const { toasts, showToast, dismissToast } = useToasts()
  const { bursts, fire: fireConfetti } = useConfetti()

  async function loadTasks() {
    try {
      setLoading(true)
      setLoadError('')

      const data = await getTasks()
      setTasks(data)
    } catch (error) {
      if (error instanceof UnauthorizedError) return handleLogout()

      console.error('Error loading tasks:', error)
      setLoadError('Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!user) return

    loadTasks()
  }, [user])

  // Keyboard shortcuts: N = new task, / = search, Esc = close
  useEffect(() => {
    if (!user) return

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (showForm) closeForm()
        else if (editingTask) closeEdit()
        else if (sidebarOpen) setSidebarOpen(false)
        else if (document.activeElement === searchRef.current) {
          searchRef.current?.blur()
        }
        return
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (showForm || editingTask || isTypingTarget(e.target)) return

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        setShowForm(true)
      } else if (e.key === '/') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)

    return () => window.removeEventListener('keydown', onKeyDown)
  }, [user, showForm, editingTask, sidebarOpen])

  function flushPendingDeletes() {
    pendingDeletes.current.forEach(({ task, timer }) => {
      window.clearTimeout(timer)
      deleteTask(task.id).catch(() => {})
    })

    pendingDeletes.current.clear()
  }

  function handleLogout() {
    flushPendingDeletes()
    clearSession()

    setTasks([])
    setLoading(true)
    setLoadError('')
    setStatusFilter('ALL')
    setSearch('')
    setSidebarOpen(false)
    setShowForm(false)
    setEditingTask(null)
    setUser(null)
  }

  function closeForm() {
    setShowForm(false)
    setCreateError('')
  }

  async function addTask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (!title.trim() || creating) return

    try {
      setCreating(true)
      setCreateError('')

      const createdTask = await createTask(
        title,
        description,
        dueDate,
        priority
      )

      setTasks(prev => [createdTask, ...prev])
      setTitle('')
      setDescription('')
      setDueDate('')
      setPriority('MEDIUM')
      closeForm()

      showToast('Task created', { type: 'success' })
    } catch (error) {
      if (error instanceof UnauthorizedError) return handleLogout()

      console.error('Error creating task:', error)
      setCreateError('Failed to create task. Please try again.')
    } finally {
      setCreating(false)
    }
  }

  async function handleStatusChange(
    taskId: number,
    status: Task['status'],
    origin?: { x: number; y: number }
  ) {
    try {
      const updatedTask = await updateTask(taskId, status)

      setTasks(prev =>
        prev.map(task => (task.id === taskId ? updatedTask : task))
      )

      if (status === 'COMPLETED') {
        if (origin) fireConfetti(origin.x, origin.y)

        showToast('Nice work! Task completed', {
          type: 'success',
          duration: 2500,
        })
      } else {
        showToast(`Moved to ${STATUS_LABELS[status]}`, {
          type: 'success',
          duration: 2500,
        })
      }
    } catch (error) {
      if (error instanceof UnauthorizedError) return handleLogout()

      console.error('Error updating task status:', error)
      showToast('Could not update the task status.', { type: 'error' })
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

  async function saveEdit(e: FormEvent<HTMLFormElement>) {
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

      showToast('Changes saved', { type: 'success' })
    } catch (error) {
      if (error instanceof UnauthorizedError) return handleLogout()

      console.error('Error saving task:', error)
      setEditError('Could not save changes. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  // Delete: hide the task now, really delete after the undo time runs out
  function finalizeDelete(task: Task) {
    pendingDeletes.current.delete(task.id)

    deleteTask(task.id).catch(error => {
      if (error instanceof UnauthorizedError) return handleLogout()

      console.error('Error deleting task:', error)

      setTasks(prev => [...prev, task].sort((a, b) => b.id - a.id))
      showToast('Could not delete the task. It was restored.', {
        type: 'error',
      })
    })
  }

  function undoDelete(taskId: number) {
    const pending = pendingDeletes.current.get(taskId)

    if (!pending) return

    window.clearTimeout(pending.timer)
    pendingDeletes.current.delete(taskId)

    setTasks(prev => [...prev, pending.task].sort((a, b) => b.id - a.id))
  }

  function handleDelete(task: Task) {
    setTasks(prev => prev.filter(item => item.id !== task.id))

    const timer = window.setTimeout(
      () => finalizeDelete(task),
      UNDO_MS + 500
    )

    pendingDeletes.current.set(task.id, { task, timer })

    showToast('Task deleted', {
      type: 'success',
      duration: UNDO_MS,
      actionLabel: 'Undo',
      onAction: () => undoDelete(task.id),
    })
  }

  function clearFilters() {
    setStatusFilter('ALL')
    setSearch('')
  }

  if (!user) {
    return <LoginPage onLoggedIn={setUser} />
  }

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

  const hasFilters = statusFilter !== 'ALL' || searchText !== ''
  const show = (value: number) => (loading ? '–' : value)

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

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-icon">T</span>
          <span>TaskForge</span>
        </div>

        <p className="nav-label">WORKSPACE</p>

        <nav className="navigation">
          <a
            className="nav-item active"
            href="#"
            onClick={e => {
              e.preventDefault()
              setSidebarOpen(false)
            }}
          >
            <span>▦</span> Dashboard
          </a>

          <a
            className="nav-item"
            href="#tasks"
            onClick={() => setSidebarOpen(false)}
          >
            <span>☷</span> My Tasks
          </a>

          <a
            className="nav-item"
            href="#"
            onClick={e => {
              e.preventDefault()
              setSidebarOpen(false)
            }}
          >
            <span>◷</span> Activity
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="profile">
            <div className="avatar">{initials}</div>
            <div>
              <strong>{user.name}</strong>
              <small>{user.email}</small>
            </div>
          </div>

          <button
            type="button"
            className="logout-button"
            onClick={handleLogout}
          >
            Log out
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <main className="main-content">

        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            <div>
              <span className="breadcrumb">Workspace /</span>
              <strong> Dashboard</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <ThemeToggle />

            <button
              className="primary-button"
              onClick={() => setShowForm(true)}
              title="Create task (N)"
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
              <h2 key={String(show(tasks.length))} className="stat-value">
                {show(tasks.length)}
              </h2>
              <small>Tasks in your workspace</small>
            </div>

            <div className="stat-card">
              <span className="stat-icon orange">◷</span>
              <p>In Progress</p>
              <h2 key={String(show(inProgress))} className="stat-value">
                {show(inProgress)}
              </h2>
              <small>Currently being worked on</small>
            </div>

            <div className="stat-card">
              <span className="stat-icon green">✓</span>
              <p>Completed</p>
              <h2 key={String(show(completed))} className="stat-value">
                {show(completed)}
              </h2>
              <small>Successfully finished</small>
            </div>

            <div className="stat-card">
              <span className="stat-icon blue">☷</span>
              <p>Pending</p>
              <h2 key={String(show(pending))} className="stat-value">
                {show(pending)}
              </h2>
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
                {hasFilters
                  ? `${visibleTasks.length} of ${tasks.length}`
                  : tasks.length}{' '}
                {tasks.length === 1 ? 'task' : 'tasks'}
              </span>
            </div>

            <div className="filter-bar">
              <input
                ref={searchRef}
                className="search-input"
                type="search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search tasks...  ( / )"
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
              {loading &&
                [0, 1, 2].map(index => (
                  <div
                    className="task-row skeleton-row"
                    key={index}
                    aria-hidden="true"
                  >
                    <div className="task-details">
                      <div className="skeleton-line skeleton-title" />
                      <div className="skeleton-line skeleton-text" />
                    </div>
                    <div className="skeleton-line skeleton-pill" />
                  </div>
                ))}

              {!loading && loadError && (
                <div className="empty-card">
                  <span className="empty-card-icon">
                    <svg
                      width="26"
                      height="26"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12.5" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                  </span>
                  <h3>Couldn't load your tasks</h3>
                  <p>{loadError}</p>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={loadTasks}
                  >
                    Try again
                  </button>
                </div>
              )}

              {!loading &&
                !loadError &&
                visibleTasks.map((task, index) => {
                  const done = task.status === 'COMPLETED'

                  return (
                    <div
                      className={`task-row ${done ? 'done' : ''}`}
                      key={task.id}
                      style={{ '--i': Math.min(index, 12) } as CSSProperties}
                    >
                      <button
                        type="button"
                        className={`check-button ${done ? 'checked' : ''}`}
                        aria-pressed={done}
                        aria-label={
                          done
                            ? `Mark "${task.title}" as pending`
                            : `Mark "${task.title}" as completed`
                        }
                        onClick={e =>
                          handleStatusChange(
                            task.id,
                            done ? 'PENDING' : 'COMPLETED',
                            originOf(e.currentTarget)
                          )
                        }
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      </button>

                      <div className="task-details">
                        <div className="task-title-row">
                          <h3>{task.title}</h3>
                          <span
                            className={`priority-badge ${task.priority.toLowerCase()}`}
                          >
                            {PRIORITY_LABELS[task.priority]}
                          </span>
                        </div>

                        {task.description && <p>{task.description}</p>}

                        {task.dueDate && (
                          <span
                            className={`due-date ${
                              isOverdue(task.dueDate, task.status)
                                ? 'overdue'
                                : ''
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
                          aria-label={`Status of ${task.title}`}
                          onChange={e =>
                            handleStatusChange(
                              task.id,
                              e.target.value as Task['status'],
                              originOf(e.currentTarget)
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
                          onClick={() => handleDelete(task)}
                          aria-label={`Delete ${task.title}`}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )
                })}

              {!loading && !loadError && tasks.length === 0 && (
                <div className="empty-card">
                  <span className="empty-card-icon">
                    <svg
                      width="26"
                      height="26"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M9 11l3 3L22 4" />
                      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                    </svg>
                  </span>
                  <h3>No tasks yet</h3>
                  <p>Create your first task and start tracking your work.</p>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => setShowForm(true)}
                  >
                    + Create your first task
                  </button>
                </div>
              )}

              {!loading &&
                !loadError &&
                tasks.length > 0 &&
                visibleTasks.length === 0 && (
                  <div className="empty-card">
                    <span className="empty-card-icon">
                      <svg
                        width="26"
                        height="26"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      </svg>
                    </span>
                    <h3>No matching tasks</h3>
                    <p>Try a different search or filter.</p>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={clearFilters}
                    >
                      Clear filters
                    </button>
                  </div>
                )}
            </div>
          </section>

        </section>
      </main>

      {showForm && (
        <div
          className="modal-overlay"
          onMouseDown={e => {
            if (e.target === e.currentTarget) closeForm()
          }}
        >
          <form
            className="task-form"
            onSubmit={addTask}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-task-heading"
          >
            <h2 id="create-task-heading">Create New Task</h2>

            <label htmlFor="create-title">Task Title</label>
            <input
              id="create-title"
              autoFocus
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Enter task title"
              required
            />

            <label htmlFor="create-description">Description</label>
            <textarea
              id="create-description"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Describe your task"
            />

            <label htmlFor="create-due">Due date (optional)</label>
            <input
              id="create-due"
              type="date"
              value={dueDate}
              onChange={e => setDueDate(e.target.value)}
            />

            <label htmlFor="create-priority">Priority</label>
            <select
              id="create-priority"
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
        <div
          className="modal-overlay"
          onMouseDown={e => {
            if (e.target === e.currentTarget) closeEdit()
          }}
        >
          <form
            className="task-form"
            onSubmit={saveEdit}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-task-heading"
          >
            <h2 id="edit-task-heading">Edit Task</h2>

            <label htmlFor="edit-title">Task Title</label>
            <input
              id="edit-title"
              autoFocus
              value={editTitle}
              onChange={e => setEditTitle(e.target.value)}
              placeholder="Enter task title"
              required
            />

            <label htmlFor="edit-description">Description</label>
            <textarea
              id="edit-description"
              value={editDescription}
              onChange={e => setEditDescription(e.target.value)}
              placeholder="Describe your task"
            />

            <label htmlFor="edit-due">Due date (optional)</label>
            <input
              id="edit-due"
              type="date"
              value={editDueDate}
              onChange={e => setEditDueDate(e.target.value)}
            />

            <label htmlFor="edit-priority">Priority</label>
            <select
              id="edit-priority"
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

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <ConfettiLayer bursts={bursts} />

    </div>
  )
}

export default App