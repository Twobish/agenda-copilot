import { useEffect, useRef, useState } from 'react'
import './AssistantPanel.css'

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
    label: 'Notes list',
    prefix: 'list notes',
    hint: 'Shows all saved notes',
  },
]

const TAIL_SUGGESTIONS = ['today', 'tomorrow', '2026-03-05']

export default function AssistantPanel({ onAction }) {
  const [message, setMessage] = useState('')
  const [history, setHistory] = useState([
    {
      role: 'assistant',
      text:
        'Hi! I can help you manage tasks and notes.\n\nUse the quick actions below or choose a command starter to build your message faster.',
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
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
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
    if (!message.trim()) {
      setMessage(tail)
      setActivePrefix('')
      setActiveHint('')
      focusInputToEnd()
      return
    }

    const needsSpace = message.endsWith(' ') ? '' : ' '
    const next = `${message}${needsSpace}${tail}`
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
    } catch {
      setHistory((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Something went wrong. Please make sure the server is running.',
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

        {(message.startsWith('add task ') || message.startsWith('show tasks for ')) && (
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