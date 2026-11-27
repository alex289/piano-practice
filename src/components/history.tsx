import { Clock3, History as HistoryIcon, LockKeyhole, LogIn } from 'lucide-react'
import { useState } from 'react'
import type { History } from '../practice/history'
import { accuracy, detailFor, titleFor } from '../practice/exercises'
import type { Settings } from '../practice/exercises'
import { Button } from './ui/button'
import { Badge } from './ui/badge'

export function elapsed(ms: number) {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function HistoryPanel({
  history,
  error,
  retry,
  signIn,
  load,
}: {
  history: History | null
  error: string
  retry: () => void
  signIn: () => void
  load: (settings: Settings) => void
}) {
  const [filter, setFilter] = useState('all')
  const rows = history?.attempts.filter(
    (attempt) => filter === 'all' || filter === attempt.settings.mode,
  )
  return (
    <aside className="panel history">
      <div className="panel-heading">
        <HistoryIcon size={18} />
        <h2>Recent attempts</h2>
      </div>
      {error && (
        <div className="history-error" role="status">
          <p>{error}</p>
          <Button size="sm" variant="outline" onClick={retry}>
            Retry
          </Button>
        </div>
      )}
      {!history && !error && <p className="empty-history">Loading history…</p>}
      {history && !history.user && (
        <div className="history-locked">
          <span className="history-icon">
            <LockKeyhole size={19} />
          </span>
          <h3>Keep your progress</h3>
          <p>
            {history.authEnabled
              ? 'Sign in with Pocket ID to save your practice attempts.'
              : 'You’re practicing as a guest. Connect Pocket ID to save your attempts.'}
          </p>
          {history.authEnabled && (
            <Button variant="outline" size="sm" onClick={signIn}>
              <LogIn /> Sign in with Pocket ID
            </Button>
          )}
        </div>
      )}
      {history?.user && (
        <>
          <select
            aria-label="Filter recent attempts"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="all">All exercises</option>
            <option value="scale">Scales</option>
            <option value="chord">Chords</option>
            <option value="rhythm">Rhythm</option>
            <option value="lick">Licks</option>
          </select>
          {!rows?.length && (
            <p className="empty-history">
              {filter === 'all'
                ? 'Complete an exercise to see it here.'
                : 'No attempts in this category.'}
            </p>
          )}
          <ul className="attempt-list">
            {rows?.map((row) => {
              const score = accuracy(row.correct, row.mistakes)
              return (
                <li key={row.id}>
                  <button
                    onClick={() => load(row.settings)}
                    title="Practice this exercise again"
                    className="attempt-row"
                  >
                    <span className="attempt-text">
                      <strong>{titleFor(row.settings)}</strong>
                      <small>{detailFor(row.settings)}</small>
                    </span>
                    <span className="attempt-meta">
                      <Badge
                        variant="outline"
                        data-grade={score >= 90 ? 'correct' : score >= 70 ? 'timing' : 'wrong'}
                      >
                        {score}%
                      </Badge>
                      <small>
                        <Clock3 size={12} /> {elapsed(row.elapsedMs)}
                      </small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </aside>
  )
}
