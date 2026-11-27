import { useCallback, useEffect, useRef, useState } from 'react'
import { audioContext, click } from './audio'
import { beatsFor, chordMatches, closestBeat, noteName, sequence } from './exercises'
import type { Settings } from './exercises'
import type { AttemptInput } from './history'

type Feedback = { kind: 'correct' | 'wrong' | 'timing' | 'neutral'; text: string }
type Run = {
  id: string
  settings: Settings
  startAt: number
  correct: number
  mistakes: number
  step: number
  streak: number
  graded: Record<number, boolean>
  feedback: Feedback | null
}
const idleFeedback: Feedback = { kind: 'neutral', text: 'Press Start when you’re ready.' }
const chordWindow = 100

export function usePractice(settings: Settings, onFinish: (attempt: AttemptInput) => void) {
  const [view, setView] = useState<Run | null>(null)
  const [phase, setPhase] = useState<'idle' | 'active' | 'complete'>('idle')
  const [pending, setPending] = useState(false)
  const [clock, setClock] = useState(0)
  const [feedback, setFeedback] = useState<Feedback>(idleFeedback)
  const [pressed, setPressed] = useState<number[]>([])
  const [marked, setMarked] = useState<{ notes: number[]; kind: 'correct' | 'wrong' } | null>(null)
  const [selected, setSelected] = useState<number[]>([])
  const active = useRef<Run | null>(null)
  const generation = useRef(0)
  const held = useRef(new Map<string, number>())
  const chordTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const chordNotes = useRef<number[]>([])
  const markTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const publish = (run: Run) => setView({ ...run, graded: { ...run.graded } })

  const mark = useCallback((notes: number[], kind: 'correct' | 'wrong') => {
    clearTimeout(markTimer.current)
    setMarked({ notes, kind })
    markTimer.current = setTimeout(() => setMarked(null), 500)
  }, [])

  const stop = useCallback((text = idleFeedback.text) => {
    generation.current++
    active.current = null
    clearTimeout(chordTimer.current)
    chordTimer.current = undefined
    chordNotes.current = []
    clearTimeout(markTimer.current)
    setMarked(null)
    setSelected([])
    setView(null)
    setPending(false)
    setFeedback({ kind: 'neutral', text })
    setPhase('idle')
  }, [])

  async function start() {
    stop()
    const next = generation.current
    let startAt = performance.now()
    if (settings.mode === 'rhythm') {
      setPending(true)
      try {
        await audioContext()
      } catch {
        if (next === generation.current) stop('The metronome could not start. Try again.')
        return
      }
      if (next !== generation.current) return
      startAt = performance.now() + (4 * 60_000) / settings.bpm + 100
    }
    const run: Run = {
      id: crypto.randomUUID?.() ?? '',
      settings,
      startAt,
      correct: 0,
      mistakes: 0,
      step: 0,
      streak: 0,
      graded: {},
      feedback: null,
    }
    active.current = run
    setClock(performance.now())
    setFeedback({
      kind: 'neutral',
      text: settings.mode === 'rhythm' ? 'Listen for the count-in.' : 'Play the highlighted notes.',
    })
    setPending(false)
    publish(run)
    setPhase('active')
  }

  const finish = useCallback(
    (run: Run, at: number) => {
      if (active.current !== run) return
      active.current = null
      clearTimeout(chordTimer.current)
      chordTimer.current = undefined
      setSelected([])
      setClock(at)
      setPhase('complete')
      publish(run)
      onFinish({
        id: run.id,
        settings: run.settings,
        correct: run.correct,
        mistakes: run.mistakes,
        elapsedMs: Math.max(0, Math.round(at - run.startAt)),
      })
    },
    [onFinish],
  )

  function gradeChord(notes: number[], at: number) {
    const run = active.current
    if (!run || run.settings.mode !== 'chord' || !notes.length) return
    const expected = sequence(run.settings)
    const correct = chordMatches(expected, notes)
    mark(notes, correct ? 'correct' : 'wrong')
    if (correct) {
      run.correct++
      run.streak++
      run.step++
      run.feedback = { kind: 'correct', text: 'Correct chord and inversion.' }
      finish(run, at)
    } else {
      run.mistakes++
      run.streak = 0
      run.feedback = {
        kind: 'wrong',
        text: `Played ${notes
          .sort((a, b) => a - b)
          .map(noteName)
          .join(', ')}. Check the chord tones and lowest note.`,
      }
      publish(run)
    }
  }

  function noteOn(source: string, note: number, at = performance.now()) {
    if (held.current.has(source)) return
    held.current.set(source, note)
    setPressed([...new Set(held.current.values())])

    const run = active.current
    if (!run) return
    if (run.settings.mode === 'rhythm') {
      if (at < run.startAt - 160) return
      const beatMs = 60_000 / run.settings.bpm
      if (at >= run.startAt + run.settings.bars * 4 * beatMs) return
      const beats = beatsFor(run.settings)
      const elapsed = at - run.startAt
      const index = closestBeat(beats, elapsed, beatMs, run.graded)
      if (index >= 0) {
        const offset = Math.round(elapsed - beats[index] * beatMs)
        run.graded[index] = true
        run.correct++
        run.streak++
        run.feedback = {
          kind: 'correct',
          text:
            Math.abs(offset) < 20
              ? 'On the beat.'
              : `${offset < 0 ? 'Early' : 'Late'} by ${Math.abs(offset)} ms.`,
        }
        mark([note], 'correct')
      } else {
        run.mistakes++
        run.streak = 0
        run.feedback = { kind: 'timing', text: 'Extra hit. Follow the marked beats.' }
        mark([note], 'wrong')
      }
      publish(run)
      return
    }
    if (run.settings.mode === 'chord') {
      const notes = [...new Set(held.current.values())]
      if (notes.length >= chordNotes.current.length) chordNotes.current = notes
      if (chordTimer.current === undefined) {
        chordTimer.current = setTimeout(() => {
          chordTimer.current = undefined
          const played = chordNotes.current
          chordNotes.current = []
          gradeChord(played, performance.now())
        }, chordWindow)
      }
      return
    }
    const target = sequence(run.settings)
    const expected = target[run.step]
    if (note === expected) {
      run.graded[run.step] = true
      run.step++
      run.correct++
      run.streak++
      run.feedback = { kind: 'correct', text: `Correct · ${noteName(note)}` }
      mark([note], 'correct')
      if (run.step === target.length) {
        finish(run, at)
        return
      }
    } else {
      run.mistakes++
      run.streak = 0
      run.feedback = {
        kind: note % 12 === expected % 12 ? 'timing' : 'wrong',
        text: `Played ${noteName(note)} · expected ${noteName(expected)}`,
      }
      mark([note], 'wrong')
    }
    publish(run)
  }

  function noteOff(source: string) {
    if (held.current.delete(source)) setPressed([...new Set(held.current.values())])
  }

  function releaseMatching(prefix: string) {
    for (const key of held.current.keys()) {
      if (key.startsWith(prefix)) held.current.delete(key)
    }
    setPressed([...new Set(held.current.values())])
  }

  useEffect(() => {
    if (phase !== 'active') return
    const timer = setInterval(() => {
      const run = active.current
      if (!run) return
      const now = performance.now()
      setClock(now)
      if (run.settings.mode !== 'rhythm') return
      const beatMs = 60_000 / run.settings.bpm
      const elapsed = now - run.startAt
      const beats = beatsFor(run.settings)
      let changed = false
      for (const [i, beat] of beats.entries()) {
        if (!(i in run.graded) && elapsed > beat * beatMs + Math.min(beatMs / 7, 160)) {
          run.graded[i] = false
          run.mistakes++
          run.streak = 0
          run.feedback = { kind: 'timing', text: 'Missed a beat. Keep going.' }
          changed = true
        }
      }
      if (elapsed >= run.settings.bars * 4 * beatMs) finish(run, now)
      else if (changed) publish(run)
    }, 33)
    return () => clearInterval(timer)
  }, [phase, finish])

  useEffect(
    () => () => {
      clearTimeout(chordTimer.current)
      clearTimeout(markTimer.current)
    },
    [],
  )

  return {
    phase,
    pending,
    view,
    clock,
    feedback: view?.feedback ?? feedback,
    pressed,
    marked,
    selected,
    start,
    stop,
    noteOn,
    noteOff,
    releaseMatching,
    toggleSelected: (note: number) =>
      setSelected((previous) =>
        previous.includes(note) ? previous.filter((x) => x !== note) : [...previous, note],
      ),
    checkSelected: () => gradeChord(selected, performance.now()),
  }
}

export function useMetronome(
  bpm: number,
  enabled: boolean,
  rhythmStart: number | null,
  rhythmBars: number,
) {
  const [beat, setBeat] = useState(-1)

  useEffect(() => {
    if (!enabled && rhythmStart === null) {
      setBeat(-1)
      return
    }
    let disposed = false
    let timer: ReturnType<typeof setInterval> | undefined
    void audioContext()
      .then((context) => {
        if (disposed) return
        const interval = 60 / bpm
        const first =
          rhythmStart === null
            ? context.currentTime + 0.06
            : context.currentTime + (rhythmStart - performance.now()) / 1000 - 4 * interval
        const total = rhythmStart === null ? Infinity : (rhythmBars + 1) * 4
        let index = Math.min(
          total,
          Math.max(0, Math.ceil((context.currentTime - first) / interval)),
        )
        function update() {
          const now = context.currentTime
          while (index < total && first + index * interval < now + 0.12) {
            const at = first + index * interval
            if (at >= now - 0.04) click(context, Math.max(at, now), index % 4 === 0)
            index++
          }
          const current = Math.floor((now - first) / interval)
          setBeat(current >= 0 && current < total ? current % 4 : -1)
        }
        update()
        timer = setInterval(update, 25)
      })
      .catch(() => setBeat(-1))
    return () => {
      disposed = true
      clearInterval(timer)
    }
  }, [bpm, enabled, rhythmStart, rhythmBars])

  return beat
}
