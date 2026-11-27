import { Play, RotateCcw, Settings2, Square } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './ui/button'
import { chords, directions, inversions, patterns, roots, scales } from '../practice/exercises'
import type { Chord, Pattern, Scale, Settings } from '../practice/exercises'

export function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}

export function Setup({
  settings,
  change,
  active,
  pending,
  start,
  stop,
}: {
  settings: Settings
  change: (value: Partial<Settings>) => void
  active: boolean
  pending: boolean
  start: () => void
  stop: () => void
}) {
  return (
    <aside className="panel setup">
      <div className="panel-heading">
        <Settings2 size={18} />
        <h2>Exercise setup</h2>
      </div>
      {settings.mode !== 'rhythm' && (
        <fieldset className="root-picker">
          <legend>Root note</legend>
          <div className="root-grid">
            {roots.map((name, root) => (
              <Button
                key={name}
                size="sm"
                variant={root === settings.root ? 'default' : 'outline'}
                onClick={() => change({ root })}
                aria-pressed={root === settings.root}
              >
                {name}
              </Button>
            ))}
          </div>
        </fieldset>
      )}
      {settings.mode === 'scale' && (
        <>
          <Choice label="Scale or mode">
            <select
              value={settings.scale}
              onChange={(event) => change({ scale: event.target.value as Scale })}
            >
              {Object.keys(scales).map((key) => (
                <option key={key}>{key}</option>
              ))}
            </select>
          </Choice>
          <div className="field-row">
            <Choice label="Direction">
              <select
                value={settings.direction}
                onChange={(event) =>
                  change({ direction: event.target.value as Settings['direction'] })
                }
              >
                {directions.map((direction) => (
                  <option key={direction}>{direction}</option>
                ))}
              </select>
            </Choice>
            <Choice label="Octaves">
              <select
                value={settings.octaves}
                onChange={(event) =>
                  change({ octaves: Number(event.target.value) as Settings['octaves'] })
                }
              >
                <option value={1}>1</option>
                <option value={2}>2</option>
              </select>
            </Choice>
          </div>
        </>
      )}
      {settings.mode === 'chord' && (
        <>
          <Choice label="Chord quality">
            <select
              value={settings.chord}
              onChange={(event) => {
                const chord = event.target.value as Chord
                change({ chord, inversion: Math.min(settings.inversion, chords[chord].length - 1) })
              }}
            >
              {Object.keys(chords).map((key) => (
                <option key={key}>{key}</option>
              ))}
            </select>
          </Choice>
          <Choice label="Inversion">
            <select
              value={settings.inversion}
              onChange={(event) => change({ inversion: Number(event.target.value) })}
            >
              {inversions.slice(0, chords[settings.chord].length).map((value, index) => (
                <option value={index} key={value}>
                  {value}
                </option>
              ))}
            </select>
          </Choice>
        </>
      )}
      {settings.mode === 'rhythm' && (
        <>
          <Choice label="Pattern">
            <select
              value={settings.pattern}
              onChange={(event) => change({ pattern: event.target.value as Pattern })}
            >
              {Object.keys(patterns).map((key) => (
                <option key={key}>{key}</option>
              ))}
            </select>
          </Choice>
          <Choice label="Bars">
            <select
              value={settings.bars}
              onChange={(event) => change({ bars: Number(event.target.value) as Settings['bars'] })}
            >
              {[1, 2, 4].map((bars) => (
                <option key={bars}>{bars}</option>
              ))}
            </select>
          </Choice>
          <p className="setup-hint">
            Listen to the one-bar count-in, then play any key on each marked beat.
          </p>
        </>
      )}
      {settings.mode === 'lick' && (
        <p className="setup-hint">
          Play a short blues turnaround, then change the root to transpose it.
        </p>
      )}
      <div className="setup-actions">
        <Button
          size="lg"
          variant={active ? 'outline' : 'default'}
          disabled={pending}
          onClick={active ? stop : start}
        >
          {active ? <Square /> : <Play />}
          {active ? 'Stop' : pending ? 'Starting…' : 'Start'}
          <kbd>Space</kbd>
        </Button>
        {active && (
          <Button size="icon-lg" variant="outline" onClick={start} aria-label="Restart practice">
            <RotateCcw />
          </Button>
        )}
      </div>
    </aside>
  )
}
