import { useEffect, useMemo, useState } from 'react'
import './TaskList.css'

function todayValue() {
  return new Date().toISOString().slice(0, 10)
}

function formatAgendaDate(value) {
  if (!value) return 'Someday'

  const date = new Date(`${value}T00:00:00`)
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function sortTasks(items) {
  return [...items].sort((a, b) => {
    const dateA = a.dueDate || '9999-12-31'
    const dateB = b.dueDate || '9999-12-31'

    if (dateA !== dateB) return dateA.localeCompare(dateB)
    return new Date(b.createdAt) - new Date(a.createdAt)
  })
}

export default function TaskList({ onRefresh }) {
  const [tasks, setTasks] = useState([])
  const [newTitle, setNewTitle] = useState('')
  const [newDueDate, setNewDueDate] = useState('')
  const [filterDate, setFilterDate] = useState('')
  const [loading, setLoading] = useState(true)

  const fetchTasks = async () => {
    try {
      const query = new URLSearchParams()

      if (filterDate) {
        query.set('dueDate', filterDate)
      }

      const url = query.toString() ? `/api/tasks?${query}` : '/api/tasks'
      const res = await fetch(url)
      const data = await res.json()
      setTasks(sortTasks(data))
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTasks()
  }, [filterDate])

  const addTask = async (e) => {
    e.preventDefault()
    if (!newTitle.trim()) return

    await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: newTitle,
        dueDate: newDueDate || null,
      }),
    })

    setNewTitle('')
    setNewDueDate('')
    fetchTasks()
    onRefresh?.()
  }

  const toggleTask = async (task) => {
    await fetch(`/api/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: !task.completed }),
    })

    fetchTasks()
    onRefresh?.()
  }

  const deleteTask = async (id) => {
    await fetch(`/api/tasks/${id}`, { method: 'DELETE' })
    fetchTasks()
    onRefresh?.()
  }

  const visibleTasks = useMemo(() => {
    if (!filterDate) return sortTasks(tasks)
    return sortTasks(tasks.filter((task) => (task.dueDate || '') === filterDate))
  }, [tasks, filterDate])

  const pending = visibleTasks.filter((t) => !t.completed)
  const done = visibleTasks.filter((t) => t.completed)

  return (
    <div className="tasks-page">
      <div className="tasks-header">
        <div>
          <h1>Tasks</h1>
          <p className="tasks-subtitle">
            Turn your tasks into a simple date-based agenda.
          </p>
        </div>
        <span className="tasks-badge">{pending.length} pending</span>
      </div>

      <form
        className="tasks-form"
        onSubmit={addTask}
        toolname="add-task"
        tooldescription="Create a new agenda task with an optional due date."
        toolautosubmit="false"
      >
        <div className="tasks-form-grid">
          <input
            type="text"
            name="title"
            required
            placeholder="Add a new task..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="tasks-input"
            toolparamtitle="Task title"
            toolparamdescription="A short title describing the task to create."
          />

          <input
            type="date"
            name="dueDate"
            value={newDueDate}
            onChange={(e) => setNewDueDate(e.target.value)}
            className="tasks-date-input"
            toolparamtitle="Due date"
            toolparamdescription="Optional task date in YYYY-MM-DD format."
          />
        </div>

        <div className="tasks-form-actions">
          <span className="tasks-helper">
            Optional date = easier agenda planning
          </span>
          <button type="submit" className="tasks-add-btn">
            Add task
          </button>
        </div>
      </form>

      <div className="tasks-toolbar">
        <button
          type="button"
          className={`tasks-filter-chip ${filterDate === '' ? 'active' : ''}`}
          onClick={() => setFilterDate('')}
        >
          All dates
        </button>

        <button
          type="button"
          className={`tasks-filter-chip ${filterDate === todayValue() ? 'active' : ''}`}
          onClick={() => setFilterDate(todayValue())}
        >
          Today
        </button>

        <input
          type="date"
          className="tasks-filter-date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
        />

        {filterDate && (
          <button
            type="button"
            className="tasks-clear-filter"
            onClick={() => setFilterDate('')}
          >
            Clear
          </button>
        )}
      </div>

      {loading ? (
        <p className="tasks-muted">Loading...</p>
      ) : visibleTasks.length === 0 ? (
        <div className="tasks-empty-card">
          <p className="tasks-muted">
            {filterDate
              ? `No tasks planned for ${formatAgendaDate(filterDate)}.`
              : 'No tasks yet. Add one above!'}
          </p>
        </div>
      ) : (
        <>
          {pending.length > 0 && (
            <div className="tasks-section">
              <div className="tasks-section-header">
                <p className="tasks-section-label">Planned</p>
                <span className="tasks-section-count">{pending.length}</span>
              </div>

              {pending.map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  onToggle={toggleTask}
                  onDelete={deleteTask}
                />
              ))}
            </div>
          )}

          {done.length > 0 && (
            <div className="tasks-section">
              <div className="tasks-section-header">
                <p className="tasks-section-label">Completed</p>
                <span className="tasks-section-count">{done.length}</span>
              </div>

              {done.map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  onToggle={toggleTask}
                  onDelete={deleteTask}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function TaskItem({ task, onToggle, onDelete }) {
  return (
    <div className={`task-card ${task.completed ? 'done' : ''}`} data-task-id={task.id}>
      <button
        type="button"
        className="task-check-btn"
        onClick={() => onToggle(task)}
        aria-label={task.completed ? 'Mark as not completed' : 'Mark as completed'}
      >
        <span className="task-check-inner">{task.completed ? '✓' : ''}</span>
      </button>

      <div className="task-copy">
        <span className="task-title">{task.title}</span>
        <div className="task-meta">
          <span className="task-date-pill">
            {task.dueDate ? formatAgendaDate(task.dueDate) : 'No date'}
          </span>
        </div>
      </div>

      <button
        type="button"
        className="task-delete-btn"
        onClick={() => onDelete(task.id)}
      >
        Delete
      </button>
    </div>
  )
}