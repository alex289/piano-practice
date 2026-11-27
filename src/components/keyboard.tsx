import { ChevronLeft, ChevronRight, KeyboardMusic, Lightbulb, Volume2, VolumeX } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Button } from './ui/button'
import { noteName, pitchClass } from '../practice/exercises'

const blackNotes = [1, 3, 6, 8, 10]
const keys = Array.from({ length: 37 }, (_, i) => {
  const black = blackNotes.includes(pitchClass(i))
  const position = Array.from({ length: i }, (_, n) => n).filter(
    (n) => !blackNotes.includes(pitchClass(n)),
  ).length
  return { offset: i, black, position }
})
export const computerKeys = ['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j', 'k']

type Props = {
  octave: number
  shift: (delta: number) => void
  target: number[]
  pressed: number[]
  selected: number[]
  marked: { notes: number[]; kind: 'correct' | 'wrong' } | null
  hints: boolean
  toggleHints: () => void
  sound: boolean
  toggleSound: () => void
  onNote: (source: string, note: number) => void
  onRelease: (source: string) => void
}

export function Keyboard(props: Props) {
  return (
    <section className="keyboard-panel panel" aria-label="Practice keyboard">
      <div className="keyboard-toolbar">
        <div className="keyboard-title">
          <KeyboardMusic size={19} />
          <h2>Keyboard</h2>
        </div>
        <div className="keyboard-tools">
          <Button variant="ghost" size="sm" aria-pressed={props.hints} onClick={props.toggleHints}>
            <Lightbulb />
            Hints
          </Button>
          <Button variant="ghost" size="sm" aria-pressed={props.sound} onClick={props.toggleSound}>
            {props.sound ? <Volume2 /> : <VolumeX />}
            <span>Sound</span>
          </Button>
          <div className="octave-controls">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Lower keyboard octave"
              onClick={() => props.shift(-1)}
              disabled={props.octave <= 2}
            >
              <ChevronLeft />
            </Button>
            <span>
              C{props.octave}–C{props.octave + 3}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Raise keyboard octave"
              onClick={() => props.shift(1)}
              disabled={props.octave >= 4}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </div>
      <div className="keyboard-scroll">
        <div className="piano">
          {keys.map(({ offset, black, position }) => {
            const note = (props.octave + 1) * 12 + offset
            const label = noteName(note)
            const pressed = props.pressed.includes(note) || props.selected.includes(note)
            const state = props.marked?.notes.includes(note)
              ? props.marked.kind
              : pressed
                ? 'held'
                : props.hints && props.target.includes(note)
                  ? 'target'
                  : undefined
            const source = `key:${note}`
            return (
              <button
                key={offset}
                type="button"
                className={`piano-key ${black ? 'black-key' : 'white-key'}`}
                style={{ '--position': position } as CSSProperties}
                data-state={state}
                aria-label={label}
                aria-pressed={pressed}
                onPointerDown={(event) => {
                  if (event.button !== 0) return
                  event.currentTarget.setPointerCapture(event.pointerId)
                  props.onNote(source, note)
                }}
                onLostPointerCapture={() => props.onRelease(source)}
                onClick={(event) => {
                  if (event.detail === 0) {
                    props.onNote(source, note)
                    props.onRelease(source)
                  }
                }}
              >
                {state === 'target' && <span className="key-dot" />}
                {((!black && pitchClass(note) === 0) || state) && (
                  <span className="key-label">{label}</span>
                )}
              </button>
            )
          })}
        </div>
      </div>
      <p className="keyboard-help">
        Play your MIDI piano, click a key, or use <kbd>A</kbd>–<kbd>K</kbd> on your computer.{' '}
        <kbd>Z</kbd> / <kbd>X</kbd> shifts the octave.
      </p>
    </section>
  )
}
