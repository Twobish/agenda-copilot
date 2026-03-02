import { useEffect, useRef, useState } from 'react'
import { executeAgendaCommand } from '../utils/webmcpDemo.js'
import './AssistantPanel.css'

function todayValue() {
  return new Date().toISOString().slice(0, 10)
}

function tomorrowValue() {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  return date.toISOString().slice(0, 10)
}

const QUICK_ACTIONS = [
  {
    label: 'Add task',
    description: 'Create a new dated task',
    type: 'prefill',
    value: 'add task ',
  },
  {
    label: 'Add note',
    description: 'Save a quick note',
    type: 'prefill',
    value: 'add note ',
  },
  {
    label: 'Show today',
    description: 'See today’s agenda',
    type: 'send',
    value: 'show tasks for today',
  },
  {
    label: 'List notes',
    description: 'Open all saved notes',
    type: 'send',
    value: 'list notes',
  },
]

const COMMAND_STARTERS = [
  {
    label: 'Task command',
    prefix: 'add task ',
    hint: 'Example: add task Buy groceries for tomorrow',
  },
  {
    label: 'Note command',
    prefix: 'add note ',
    hint: 'Example: add note Meeting at 3pm',
  },
  {
    label: 'Agenda command',
    prefix: 'show tasks for ',
    hint: 'Example: show tasks for today',
  },
  {
    label: 'Complete task',
    prefix: 'complete task ',
    hint: 'Example: complete task Buy groceries',
  },
  {
    label: 'Delete task',
    prefix: 'delete task ',
    hint: 'Example: delete task Buy groceries',
  },
  {
    label: 'Notes list',
    prefix: 'list notes',
    hint: 'Shows all saved notes',
  },
]

const TAIL_SUGGESTIONS = ['today', 'tomorrow', todayValue(), tomorrowValue()]

export default function AssistantPanel({ onAction }) {
  const [message, setMessage] = useState('')
  const [history, setHistory] = useState([
    {
      role: 'assistant',
      text:
        'Hi! This panel demonstrates WebMCP-style tools.\n\n• Declarative tools: add task, add note\n• Imperative tools: show tasks, complete task, delete task, list notes',
    },
  ])
  const [loading, setLoading] = useState(false)
  const [helperOpen, setHelperOpen] = useState(false)
  const [activePrefix, setActivePrefix] = useState('')
  const [activeHint, setActiveHint] = useState('')

  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    })
  }, [history, loading])

  const autoResize = () => {
    const el = inputRef.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = `${Math.min(el.scrollHeight, 130)}px`
  }

  useEffect(() => {
    autoResize()
  }, [message])

  const focusInputToEnd = () => {
    requestAnimationFrame(() => {
      if (!inputRef.current) return
      inputRef.current.focus()
      const length = inputRef.current.value.length
      inputRef.current.setSelectionRange(length, length)
    })
  }

  const prefillCommand = (prefix, hint = '') => {
    setMessage(prefix)
    setActivePrefix(prefix)
    setActiveHint(hint)
    setHelperOpen(false)
    focusInputToEnd()
  }

  const appendTail = (tail) => {
    const trimmed = message.trimEnd()

    if (!trimmed) {
      setMessage(tail)
      setActivePrefix('')
      setActiveHint('')
      focusInputToEnd()
      return
    }

    let next = trimmed

    if (trimmed.startsWith('add task ')) {
      const body = trimmed.replace(/^add task\s+/i, '').trim()

      // if body starts with a date, convert it to title-first form
      const leadingDateMatch = body.match(
        /^(today|tomorrow|\d{4}-\d{2}-\d{2})\s+(.+)$/i
      )

      if (leadingDateMatch) {
        const titlePart = leadingDateMatch[2].trim()
        next = `add task ${titlePart} for ${tail}`
      } else {
        const hasExistingDate = /\s(?:for\s+)?(today|tomorrow|\d{4}-\d{2}-\d{2})$/i.test(trimmed)

        if (hasExistingDate) {
          next = trimmed.replace(
            /\s(?:for\s+)?(today|tomorrow|\d{4}-\d{2}-\d{2})$/i,
            ` for ${tail}`
          )
        } else {
          next = `${trimmed} for ${tail}`
        }
      }
    } else if (trimmed.startsWith('show tasks for ')) {
      const hasExistingDate = /(today|tomorrow|\d{4}-\d{2}-\d{2})$/i.test(trimmed)

      if (hasExistingDate) {
        next = trimmed.replace(
          /(today|tomorrow|\d{4}-\d{2}-\d{2})$/i,
          tail
        )
      } else {
        next = `${trimmed} ${tail}`
      }
    } else {
      next = `${trimmed} ${tail}`
    }

    setMessage(next)
    focusInputToEnd()
  }

  const clearActivePrefix = () => {
    setActivePrefix('')
    setActiveHint('')
    setMessage('')
    focusInputToEnd()
  }

  const send = async (text) => {
    const input = (text || message).trim()
    if (!input || loading) return

    setHistory((prev) => [...prev, { role: 'user', text: input }])
    setMessage('')
    setActivePrefix('')
    setActiveHint('')
    setLoading(true)

    try {
      const toolResult = await executeAgendaCommand(input)

      if (toolResult?.handled) {
        setHistory((prev) => [
          ...prev,
          { role: 'assistant', text: toolResult.reply || 'Done.' },
        ])
        onAction?.()
        return
      }

      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: input }),
      })

      const data = await res.json()

      setHistory((prev) => [
        ...prev,
        { role: 'assistant', text: data.reply || 'Done.' },
      ])

      onAction?.()
    } catch (error) {
      setHistory((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            error?.message ||
            'Something went wrong. Please make sure the server is running.',
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  const handleQuickAction = (action) => {
    if (action.type === 'send') {
      send(action.value)
      return
    }

    prefillCommand(action.value, `Continue this command: ${action.value}`)
  }

  const showTailSuggestions =
    message.startsWith('add task ') || message.startsWith('show tasks for ')

  return (
    <div className="assistant-panel">
      <div className="assistant-header">
        <span className="assistant-dot" />
        <span className="assistant-title">Copilot</span>
      </div>

      <div className="assistant-tools">
        <div className="quick-actions-grid">
          {QUICK_ACTIONS.map((action) => (
            <button
              key={action.label}
              type="button"
              className="quick-action-card"
              onClick={() => handleQuickAction(action)}
            >
              <span className="quick-action-label">{action.label}</span>
              <span className="quick-action-description">
                {action.description}
              </span>
            </button>
          ))}
        </div>

        <div className="command-helper">
          <button
            type="button"
            className={`command-helper-toggle ${helperOpen ? 'open' : ''}`}
            onClick={() => setHelperOpen((prev) => !prev)}
          >
            <span>Command helper</span>
            <span className="command-helper-icon">{helperOpen ? '−' : '+'}</span>
          </button>

          {helperOpen && (
            <div className="command-menu">
              <div className="command-menu-header">
                <p>Pick a command starter</p>
                <span>Fills the input for you</span>
              </div>

              <div className="command-menu-list">
                {COMMAND_STARTERS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="command-option"
                    onClick={() => prefillCommand(item.prefix, item.hint)}
                  >
                    <span className="command-option-title">{item.label}</span>
                    <code className="command-option-prefix">{item.prefix}</code>
                    <span className="command-option-hint">{item.hint}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="chat-history">
        {history.map((msg, i) => (
          <div key={i} className={`chat-bubble ${msg.role}`}>
            <pre className="bubble-text">{msg.text}</pre>
          </div>
        ))}

        {loading && (
          <div className="chat-bubble assistant">
            <span className="typing-dots">
              <span />
              <span />
              <span />
            </span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <div className="assistant-footer">
        {activePrefix && (
          <div className="input-helper-bar">
            <div className="input-helper-copy">
              <span className="input-helper-label">Selected command</span>
              <code className="input-helper-prefix">{activePrefix}</code>
              {activeHint && (
                <span className="input-helper-hint">{activeHint}</span>
              )}
            </div>

            <button
              type="button"
              className="input-helper-clear"
              onClick={clearActivePrefix}
            >
              Clear
            </button>
          </div>
        )}

        {showTailSuggestions && (
          <div className="tail-suggestions">
            {TAIL_SUGGESTIONS.map((item) => (
              <button
                key={item}
                type="button"
                className="tail-chip"
                onClick={() => appendTail(item)}
              >
                {item}
              </button>
            ))}
          </div>
        )}

        <div className="input-row">
          <textarea
            ref={inputRef}
            className="chat-input"
            placeholder="Choose an action or type a command..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKey}
            rows={1}
          />
          <button
            type="button"
            className="send-btn"
            onClick={() => send()}
            disabled={loading}
          >
            ↑
          </button>
        </div>
      </div>
    </div>
  )
}