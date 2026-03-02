import { useEffect, useState } from 'react'
import './NoteList.css'

function formatNoteDate(note) {
  const target = note.updatedAt || note.createdAt
  if (!target) return 'No date'

  const date = new Date(target)
  const base = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })

  return note.updatedAt ? `${base} · edited` : base
}

export default function NoteList({ onRefresh }) {
  const [notes, setNotes] = useState([])
  const [newContent, setNewContent] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editingContent, setEditingContent] = useState('')
  const [loading, setLoading] = useState(true)

  const fetchNotes = async () => {
    try {
      const res = await fetch('/api/notes')
      const data = await res.json()
      setNotes(data)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchNotes()
  }, [])

  const addNote = async (e) => {
    e.preventDefault()
    if (!newContent.trim()) return

    await fetch('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: newContent }),
    })

    setNewContent('')
    fetchNotes()
    onRefresh?.()
  }

  const startEdit = (note) => {
    setEditingId(note.id)
    setEditingContent(note.content)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditingContent('')
  }

  const saveEdit = async (id) => {
    if (!editingContent.trim()) return

    await fetch(`/api/notes/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: editingContent }),
    })

    cancelEdit()
    fetchNotes()
    onRefresh?.()
  }

  const deleteNote = async (id) => {
    await fetch(`/api/notes/${id}`, { method: 'DELETE' })
    fetchNotes()
    onRefresh?.()
  }

  return (
    <div className="notes-page">
      <div className="notes-header">
        <div>
          <h1>Notes</h1>
          <p className="notes-subtitle">
            Save quick thoughts, meeting points, or reminders.
          </p>
        </div>
        <span className="notes-badge">{notes.length} total</span>
      </div>

      <form
        className="notes-form"
        onSubmit={addNote}
        toolname="add-note"
        tooldescription="Save a short note or reminder for the user."
        toolautosubmit="false"
      >
        <textarea
          name="content"
          required
          placeholder="Write a note..."
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          className="notes-input"
          rows={4}
          toolparamtitle="Note content"
          toolparamdescription="The text content to save as a new note."
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.ctrlKey) addNote(e)
          }}
        />
        <div className="notes-form-actions">
          <span className="notes-helper">Tip: press Ctrl + Enter to save</span>
          <button type="submit" className="notes-save-btn">
            Save note
          </button>
        </div>
      </form>

      {loading ? (
        <p className="notes-muted">Loading...</p>
      ) : notes.length === 0 ? (
        <div className="notes-empty-card">
          <p className="notes-muted">No notes yet. Write your first one above.</p>
        </div>
      ) : (
        <div className="notes-grid">
          {[...notes].reverse().map((note) => (
            <div key={note.id} className="note-card" data-note-id={note.id}>
              {editingId === note.id ? (
                <textarea
                  className="note-edit-input"
                  value={editingContent}
                  onChange={(e) => setEditingContent(e.target.value)}
                  rows={4}
                />
              ) : (
                <p className="note-card-content">{note.content}</p>
              )}

              <div className="note-card-footer">
                <span className="note-date">{formatNoteDate(note)}</span>

                <div className="note-actions">
                  {editingId === note.id ? (
                    <>
                      <button
                        type="button"
                        className="note-action-btn note-save-inline"
                        onClick={() => saveEdit(note.id)}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="note-action-btn note-cancel-inline"
                        onClick={cancelEdit}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="note-action-btn"
                        onClick={() => startEdit(note)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="note-action-btn note-delete-btn"
                        onClick={() => deleteNote(note.id)}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}