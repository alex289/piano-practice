import { Check, CheckCircle2, CircleAlert, Flag, RotateCcw, Timer } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { accuracy, beatsFor, detailFor, noteName, sequence, titleFor } from '../practice/exercises'
import type { Settings } from '../practice/exercises'
import type { usePractice } from '../practice/use-practice'
import { elapsed } from './history'
import { Button } from './ui/button'

export function PracticeStage({
  settings,
  practice,
  hints,
  beat,
  nextRoot,
}: {
  settings: Settings
  practice: ReturnType<typeof usePractice>
  hints: boolean
  beat: number
  nextRoot: () => void
}) {
  const { view, phase, clock, feedback, checkSelected, selected } = practice
  const rhythm = settings.mode === 'rhythm'
  const chord = settings.mode === 'chord'
  const notes = sequence(settings)
  const beats = rhythm ? beatsFor(settings) : []
  const elapsedMs = view ? Math.max(0, clock - view.startAt) : 0
  const beatPosition = elapsedMs / (60_000 / settings.bpm)
  const countingIn = rhythm && phase === 'active' && view && clock < view.startAt
  const total = rhythm ? beats.length : chord ? 1 : notes.length
  const current = rhythm
    ? beats.findIndex((_, i) => !(i in (view?.graded ?? {})))
    : (view?.step ?? 0)
  const score = accuracy(view?.correct ?? 0, view?.mistakes ?? 0)
  const row = useRef<HTMLDivElement>(null)
  const activeStep = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!activeStep.current || !row.current || phase !== 'active') return
    const left =
      activeStep.current.offsetLeft +
      activeStep.current.offsetWidth / 2 -
      row.current.clientWidth / 2
    row.current.scrollTo({ left, behavior: 'auto' })
  }, [current, phase])

  const Icon =
    feedback.kind === 'correct' ? Check : feedback.kind === 'neutral' ? Flag : CircleAlert
  let target = hints && notes[current] !== undefined ? noteName(notes[current]) : 'Play next note'
  if (chord) target = titleFor(settings)
  if (rhythm)
    target = countingIn
      ? beat >= 0
        ? String(beat + 1)
        : 'Listen'
      : phase === 'active'
        ? `${Math.min(settings.bars, Math.floor(beatPosition / 4) + 1)} / ${settings.bars}`
        : 'Ready'
  return (
    <div className="stage-content">
      <div className="stage-heading">
        <div>
          <h2>{titleFor(settings)}</h2>
          <p>{detailFor(settings)}</p>
        </div>
        <span className="step-count">
          {view ? (rhythm ? Object.keys(view.graded).length : view.step) : 0} / {total}
        </span>
      </div>
      <div className="target-card" data-summary={phase === 'complete'}>
        {phase === 'complete' ? (
          <>
            <CheckCircle2 className="success-icon" size={24} />
            <span className="target-label">Exercise complete</span>
            <strong className="target-value">{score}%</strong>
            <p>
              {view?.correct} correct · {view?.mistakes}{' '}
              {view?.mistakes === 1 ? 'mistake' : 'mistakes'}
            </p>
            <div className="summary-actions">
              <Button size="sm" onClick={() => void practice.start()}>
                <RotateCcw /> Again
              </Button>
              {!rhythm && (
                <Button size="sm" variant="outline" onClick={nextRoot}>
                  Next root
                </Button>
              )}
            </div>
          </>
        ) : (
          <>
            <span className="target-label">
              {chord
                ? 'Play this chord'
                : rhythm
                  ? countingIn
                    ? 'Count-in'
                    : phase === 'active'
                      ? 'Current bar'
                      : 'Rhythm drill'
                  : 'Next note'}
            </span>
            <strong className="target-value" data-compact={target.length > 6}>
              {target}
            </strong>
            <p>
              {chord
                ? `${detailFor(settings)}${hints ? ` · ${notes.map(noteName).join('  ')}` : ''}`
                : rhythm
                  ? 'Play any key on the marked beats'
                  : hints
                    ? 'Match the highlighted key'
                    : 'Keyboard hints are off'}
            </p>
            {chord && phase === 'active' && selected.length > 0 && (
              <Button className="check-chord" size="sm" onClick={checkSelected}>
                Check chord ({selected.length})
              </Button>
            )}
          </>
        )}
      </div>
      {rhythm ? (
        <div className="rhythm-grid" aria-label="Rhythm pattern">
          {Array.from({ length: settings.bars }, (_, bar) => (
            <div className="rhythm-bar" key={bar}>
              <span>Bar {bar + 1}</span>
              <div className="beat-cells">
                {Array.from({ length: 4 }, (_, beatIndex) => {
                  const whole = bar * 4 + beatIndex
                  return (
                    <div
                      className="beat-cell"
                      key={whole}
                      data-current={
                        phase === 'active' && !countingIn && Math.floor(beatPosition) === whole
                      }
                    >
                      <span>{beatIndex + 1}</span>
                      <div className="beat-marks">
                        {beats.map(
                          (at, i) =>
                            at >= whole &&
                            at < whole + 1 && (
                              <span
                                key={i}
                                className="beat-mark"
                                style={{ left: `${10 + (at - whole) * 80}%` }}
                                data-grade={
                                  view?.graded[i] === true
                                    ? 'correct'
                                    : view?.graded[i] === false
                                      ? 'wrong'
                                      : undefined
                                }
                              />
                            ),
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="sequence" ref={row} aria-label={chord ? 'Chord tones' : 'Note sequence'}>
          {notes.map((note, i) => {
            const done = chord ? phase === 'complete' : i < current
            const next = !done && (chord || i === current)
            return (
              <span
                key={i}
                ref={next && (!chord || i === 0) ? activeStep : undefined}
                data-state={done ? 'done' : next ? 'next' : undefined}
              >
                {done && <Check size={13} />}
                {hints || done ? noteName(note) : '•'}
              </span>
            )
          })}
        </div>
      )}
      <div className="feedback" role="status" data-grade={feedback.kind}>
        <Icon size={17} /> {feedback.text}
      </div>
      <div className="stats">
        <div>
          <span>Accuracy</span>
          <strong>{view && (view.correct || view.mistakes) ? `${score}%` : '—'}</strong>
        </div>
        <div>
          <span>Streak</span>
          <strong>{view?.streak ?? 0}</strong>
        </div>
        <div>
          <span>
            <Timer size={13} /> Time
          </span>
          <strong>{elapsed(elapsedMs)}</strong>
        </div>
      </div>
    </div>
  )
}
