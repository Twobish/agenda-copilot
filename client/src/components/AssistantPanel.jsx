import { useEffect, useRef, useState } from 'react'
import './AssistantPanel.css'

const SUGGESTIONS = [
  'add task Buy groceries for today',
  'add task Submit report for tomorrow',
  'show tasks for today',
  'list notes',
]

export default function AssistantPanel({ onAction }) {
  const [message, setMessage] = useState('')
  const [history, setHistory] = useState([
    {
      role: 'assistant',
      text:
        'Hi! I can help you manage tasks and notes.\n\nTry:\n• add task Buy groceries for today\n• add note Meeting at 3pm\n• show tasks for today',
    },
  ])
  const [loading, setLoading] = useState(false)

  const chatHistoryRef = useRef(null)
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

  const send = async (text) => {
    const input = (text || message).trim()
    if (!input || loading) return

    setHistory((prev) => [...prev, { role: 'user', text: input }])
    setMessage('')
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

  return (
    <div className="assistant-panel">
      <div className="assistant-header">
        <span className="assistant-dot" />
        <span className="assistant-title">Copilot</span>
      </div>

      <div className="chat-history" ref={chatHistoryRef}>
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
        <div className="suggestions">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              className="suggestion-chip"
              onClick={() => send(s)}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="input-row">
          <textarea
            ref={inputRef}
            className="chat-input"
            placeholder="Type a command..."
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