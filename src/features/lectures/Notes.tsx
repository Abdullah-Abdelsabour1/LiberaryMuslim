import { useEffect, useRef, useState, type RefObject } from 'react'
import { normalize } from '@/shared/ui'
import { deleteNote, saveNote, useLectureLibrary, type Note } from './library'
import { durationLabel, type Lecture } from './model'
import type { Controls } from './Player'

// Notes live only in this page session, including on phones accessing a local HTTP server.
let nextNoteId = 0

export function exportNotes(notes: Note[], lookup: (id: string) => { title: string; url?: string }) {
  const content = notes
    .map((note) => {
      const item = lookup(note.lecture)
      return [
        item.title,
        note.seconds === null ? '' : `التوقيت ${durationLabel(note.seconds)}`,
        item.url,
        note.text,
      ]
        .filter(Boolean)
        .join('\n')
    })
    .join('\n\n––––––––––\n\n')
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'lecture-notes.txt'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function EditNote({ note, seek }: { note: Note; seek?: (seconds: number) => void }) {
  const [text, setText] = useState(note.text)
  useEffect(() => {
    const value = text.trim()
    if (!value || value === note.text) return
    const timer = window.setTimeout(() => saveNote({ ...note, text: value, at: Date.now() }), 500)
    return () => window.clearTimeout(timer)
  }, [note, text])
  return (
    <li className="lecture-note">
      {note.seconds !== null &&
        (seek ? (
          <button
            className="btn btn--secondary btn--sm"
            onClick={() => seek(note.seconds ?? 0)}
            aria-label={`انتقل إلى التوقيت ${durationLabel(note.seconds)}`}
          >
            <bdi>{durationLabel(note.seconds)}</bdi>
          </button>
        ) : (
          <bdi>{durationLabel(note.seconds)}</bdi>
        ))}
      <label>
        نص الملاحظة
        <textarea
          className="input"
          maxLength={5000}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={() => {
            if (text.trim() && text.trim() !== note.text)
              saveNote({ ...note, text: text.trim(), at: Date.now() })
          }}
        />
      </label>
      <button
        className="btn btn--secondary btn--sm"
        onClick={() => {
          if (window.confirm('حذف هذه الملاحظة؟')) deleteNote(note.id)
        }}
      >
        حذف الملاحظة
      </button>
    </li>
  )
}

export default function Notes({ item, controls }: { item: Lecture; controls: RefObject<Controls | null> }) {
  const library = useLectureLibrary()
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    const element = panel.current
    if (!element) return
    element.focus({ preventScroll: true })
    if (window.matchMedia('(max-width: 57.99rem)').matches) {
      element.scrollIntoView({ block: 'nearest' })
    }
  }, [])
  const notes = library.notes.filter((note) => note.lecture === item.id)
  const visible = notes.filter((note) => normalize(note.text).includes(normalize(search)))
  function seek(seconds: number) {
    if (controls.current) controls.current.seek(seconds)
    else setMessage('افتح المشغّل أولًا للانتقال إلى التوقيت.')
  }
  return (
    <aside
      ref={panel}
      id="lecture-notes"
      tabIndex={-1}
      className="card card--pad lecture-notes"
      aria-labelledby="lecture-note-title"
    >
      <h2 id="lecture-note-title">ملاحظاتي</h2>
      <form
        className="lecture-notes"
        onSubmit={(event) => {
          event.preventDefault()
          if (!text.trim()) return
          const seconds = controls.current?.currentTime() ?? null
          if (
            saveNote({
              id: String(++nextNoteId),
              lecture: item.id,
              text: text.trim(),
              at: Date.now(),
              seconds: seconds !== null && Number.isFinite(seconds) ? Math.max(0, seconds) : null,
            })
          ) {
            setText('')
            setSearch('')
            setMessage('تم حفظ الملاحظة لهذه الجلسة.')
          }
        }}
      >
        <label>
          ملاحظة جديدة
          <textarea
            className="input"
            maxLength={5000}
            required
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <button className="btn" type="submit">
          إضافة ملاحظة
        </button>
      </form>
      <p role="status">{message}</p>
      {!!notes.length && (
        <>
          <label>
            ابحث في الملاحظات
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <ul className="lecture-notes">
            {visible.map((note) => (
              <EditNote key={note.id} note={note} seek={seek} />
            ))}
          </ul>
          <button
            className="btn btn--secondary"
            onClick={() => exportNotes(notes, () => ({ title: item.title, url: item.sourceUrl }))}
          >
            تصدير الملاحظات (TXT)
          </button>
        </>
      )}
    </aside>
  )
}
