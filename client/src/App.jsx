import { useEffect, useState } from 'react'
import TaskList from './components/TaskList.jsx'
import NoteList from './components/NoteList.jsx'
import AssistantPanel from './components/AssistantPanel.jsx'
import './App.css'

export default function App() {
  const [activeTab, setActiveTab] = useState('tasks')
  const [refreshKey, setRefreshKey] = useState(0)
  const [theme, setTheme] = useState(
    () => localStorage.getItem('agenda-theme') || 'light'
  )

  const refresh = () => setRefreshKey((k) => k + 1)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('agenda-theme', theme)
  }, [theme])

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="logo">
          <span className="logo-dot" />
          <div className="logo-text">
            <span className="logo-kicker">daily planner</span>
            <strong>Agenda Copilot</strong>
            <span className="logo-tag">soft demo ui</span>
          </div>
        </div>

        <nav className="nav">
          <button
            className={`nav-item ${activeTab === 'tasks' ? 'active' : ''}`}
            onClick={() => setActiveTab('tasks')}
          >
            <span className="nav-icon">✓</span>
            Tasks
          </button>

          <button
            className={`nav-item ${activeTab === 'notes' ? 'active' : ''}`}
            onClick={() => setActiveTab('notes')}
          >
            <span className="nav-icon">✿</span>
            Notes
          </button>
        </nav>

        <div className="sidebar-card">
          <p>Little reminder</p>
          <p>
            Keep today simple. Add your tasks, leave small notes, and let the
            copilot help you organize everything softly.
          </p>
        </div>

        <button
          type="button"
          className="theme-toggle"
          onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        >
          <span>{theme === 'light' ? 'Switch to dark' : 'Switch to light'}</span>
          <span className="theme-toggle-emoji">
            {theme === 'light' ? '🌙' : '☀️'}
          </span>
        </button>

        <div className="sidebar-footer">
          <span>v1.0</span>
          <span className="footer-pill">demo</span>
        </div>
      </aside>

      <main className="main-content">
        <div className="content-area">
          {activeTab === 'tasks' && (
            <TaskList key={refreshKey} onRefresh={refresh} />
          )}
          {activeTab === 'notes' && (
            <NoteList key={refreshKey} onRefresh={refresh} />
          )}
        </div>
      </main>

      <aside className="assistant-sidebar">
        <AssistantPanel onAction={refresh} />
      </aside>
    </div>
  )
}