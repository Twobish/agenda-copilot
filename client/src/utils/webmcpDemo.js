function todayValue() {
  return new Date().toISOString().slice(0, 10)
}

function tomorrowValue() {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  return date.toISOString().slice(0, 10)
}

function normalizeDateKeyword(value) {
  if (!value) return null

  const normalized = value.trim().toLowerCase()

  if (normalized === 'today') return todayValue()
  if (normalized === 'tomorrow') return tomorrowValue()
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return normalized

  return null
}

function formatAgendaDate(value) {
  if (!value) return 'No date'

  const date = new Date(`${value}T00:00:00`)
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

async function safeJsonFetch(url, options = {}) {
  const res = await fetch(url, options)

  if (!res.ok) {
    let message = 'Request failed.'
    try {
      const data = await res.json()
      message = data.error || data.message || message
    } catch {
      // ignore
    }
    throw new Error(message)
  }

  return res.json()
}

async function getTasks(params = {}) {
  const query = new URLSearchParams()

  if (params.dueDate) query.set('dueDate', params.dueDate)
  if (typeof params.completed === 'boolean') {
    query.set('completed', String(params.completed))
  }
  if (params.search) query.set('search', params.search)

  const url = query.toString() ? `/api/tasks?${query}` : '/api/tasks'
  return safeJsonFetch(url)
}

async function getNotes() {
  return safeJsonFetch('/api/notes')
}

async function createTask({ title, dueDate = null }) {
  return safeJsonFetch('/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, dueDate }),
  })
}

async function createNote({ content }) {
  return safeJsonFetch('/api/notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  })
}

async function completeTaskByTitle(title) {
  const tasks = await getTasks({ search: title })
  const normalized = title.trim().toLowerCase()

  const exactMatch =
    tasks.find(
      (task) => !task.completed && task.title.trim().toLowerCase() === normalized
    ) ||
    tasks.find(
      (task) => !task.completed && task.title.trim().toLowerCase().includes(normalized)
    )

  if (!exactMatch) {
    return {
      handled: true,
      reply: `I could not find an unfinished task matching "${title}".`,
      tool: 'complete-task-by-title',
    }
  }

  const updated = await safeJsonFetch(`/api/tasks/${exactMatch.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ completed: true }),
  })

  return {
    handled: true,
    reply: `✓ Task completed: "${updated.title}"`,
    tool: 'complete-task-by-title',
  }
}

async function deleteTaskByTitle(title) {
  const tasks = await getTasks({ search: title })
  const normalized = title.trim().toLowerCase()

  const match =
    tasks.find((task) => task.title.trim().toLowerCase() === normalized) ||
    tasks.find((task) => task.title.trim().toLowerCase().includes(normalized))

  if (!match) {
    return {
      handled: true,
      reply: `I could not find a task matching "${title}".`,
      tool: 'delete-task-by-title',
    }
  }

  await safeJsonFetch(`/api/tasks/${match.id}`, {
    method: 'DELETE',
  })

  return {
    handled: true,
    reply: `✕ Task deleted: "${match.title}"`,
    tool: 'delete-task-by-title',
  }
}

async function showTasksForDate(rawDate) {
  const normalizedDate = normalizeDateKeyword(rawDate)

  if (!normalizedDate) {
    return {
      handled: true,
      reply:
        'Please provide a valid date like "today", "tomorrow", or "2026-03-05".',
      tool: 'show-tasks-for-date',
    }
  }

  const tasks = await getTasks({ dueDate: normalizedDate })

  if (!tasks.length) {
    return {
      handled: true,
      reply: `No tasks planned for ${formatAgendaDate(normalizedDate)}.`,
      tool: 'show-tasks-for-date',
    }
  }

  const lines = tasks.map(
    (task) => `${task.completed ? '✓' : '○'} ${task.title}`
  )

  return {
    handled: true,
    reply: `Tasks for ${formatAgendaDate(normalizedDate)}:\n\n${lines.join('\n')}`,
    tool: 'show-tasks-for-date',
  }
}

async function listSavedNotes() {
  const notes = await getNotes()

  if (!notes.length) {
    return {
      handled: true,
      reply: 'There are no saved notes yet.',
      tool: 'list-notes',
    }
  }

  const lines = [...notes]
    .reverse()
    .map((note, index) => `${index + 1}. ${note.content}`)

  return {
    handled: true,
    reply: `Saved notes:\n\n${lines.join('\n')}`,
    tool: 'list-notes',
  }
}

function parseAddTask(input) {
  const match = input.match(/^add task\s+(.+)$/i)
  if (!match) return null

  const raw = match[1].trim()

  // format: add task Buy groceries for 2026-03-02
  const titleThenDate = raw.match(
    /^(.*?)(?:\s+for\s+|\s+)(today|tomorrow|\d{4}-\d{2}-\d{2})$/i
  )

  if (titleThenDate) {
    const title = titleThenDate[1].trim()
    const dueDate = normalizeDateKeyword(titleThenDate[2])

    if (title) {
      return { title, dueDate }
    }
  }

  // format: add task 2026-03-02 Buy groceries
  const dateThenTitle = raw.match(
    /^(today|tomorrow|\d{4}-\d{2}-\d{2})\s+(.+)$/i
  )

  if (dateThenTitle) {
    const dueDate = normalizeDateKeyword(dateThenTitle[1])
    const title = dateThenTitle[2].trim()

    if (title) {
      return { title, dueDate }
    }
  }

  return {
    title: raw,
    dueDate: null,
  }
}

function parseAddNote(input) {
  const match = input.match(/^add note\s+(.+)$/i)
  if (!match) return null

  return {
    content: match[1].trim(),
  }
}

export async function executeAgendaCommand(input) {
  const normalized = input.trim()

  if (!normalized) {
    return { handled: false }
  }

  const addTaskPayload = parseAddTask(normalized)
  if (addTaskPayload) {
    if (!addTaskPayload.title) {
      return {
        handled: true,
        reply: 'Please add a task title after "add task".',
        tool: 'add-task',
      }
    }

    const task = await createTask(addTaskPayload)
    return {
      handled: true,
      reply: `✓ Task added: "${task.title}"${task.dueDate ? ` for ${formatAgendaDate(task.dueDate)}` : ''}`,
      tool: 'add-task',
    }
  }

  const addNotePayload = parseAddNote(normalized)
  if (addNotePayload) {
    if (!addNotePayload.content) {
      return {
        handled: true,
        reply: 'Please add note content after "add note".',
        tool: 'add-note',
      }
    }

    const note = await createNote(addNotePayload)
    return {
      handled: true,
      reply: `✓ Note saved: "${note.content}"`,
      tool: 'add-note',
    }
  }

  const showTasksMatch = normalized.match(/^show tasks for\s+(.+)$/i)
  if (showTasksMatch) {
    return showTasksForDate(showTasksMatch[1].trim())
  }

  if (/^list notes$/i.test(normalized)) {
    return listSavedNotes()
  }

  const completeTaskMatch = normalized.match(/^complete task\s+(.+)$/i)
  if (completeTaskMatch) {
    return completeTaskByTitle(completeTaskMatch[1].trim())
  }

  const deleteTaskMatch = normalized.match(/^delete task\s+(.+)$/i)
  if (deleteTaskMatch) {
    return deleteTaskByTitle(deleteTaskMatch[1].trim())
  }

  return { handled: false }
}