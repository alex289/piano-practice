import { createFileRoute } from '@tanstack/react-router'
import { createAuthClient } from 'better-auth/react'
import {
  AudioLines,
  Cable,
  ChevronDown,
  CircleHelp,
  Drum,
  LogIn,
  LogOut,
  Moon,
  Music2,
  Piano,
  Play,
  Square,
  Sun,
} from 'lucide-react'
import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { Button } from '../components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { HistoryPanel } from '../components/history'
import { Keyboard, computerKeys } from '../components/keyboard'
import { Setup } from '../components/setup'
import { PracticeStage } from '../components/stage'
import { audioContext, playNote } from '../practice/audio'
import { defaults, sequence } from '../practice/exercises'
import type { Mode, Settings } from '../practice/exercises'
import type { AttemptInput, History } from '../practice/history'
import { useMidi } from '../practice/use-midi'
import { useMetronome, usePractice } from '../practice/use-practice'

export const Route = createFileRoute('/')({ component: PianoPractice })
const authClient = createAuthClient()
const modes = [
  { id: 'scale', label: 'Scales', icon: Music2 },
  { id: 'chord', label: 'Chords', icon: Piano },
  { id: 'rhythm', label: 'Rhythm', icon: Drum },
  { id: 'lick', label: 'Licks', icon: AudioLines },
] as const

function PianoPractice() {
  const [settings, setSettings] = useState<Settings>(defaults)
  const [history, setHistory] = useState<History | null>(null)
  const [historyError, setHistoryError] = useState('')
  const [unsaved, setUnsaved] = useState<AttemptInput | null>(null)
  const [metro, setMetro] = useState(false)
  const [tempoDraft, setTempoDraft] = useState<string | null>(null)
  const [hints, setHints] = useState(true)
  const [sound, setSound] = useState(true)
  const [octave, setOctave] = useState(3)
  const [light, setLight] = useState(false)
  const [showHelp, setShowHelp] = useState(false)

  const refresh = useCallback(async () => {
    setHistoryError('')
    try {
      const response = await fetch('/api/practice')
      if (!response.ok) throw new Error()
      setHistory((await response.json()) as History)
    } catch {
      setHistoryError('Couldn’t load your practice history.')
    }
  }, [])

  useEffect(() => {
    void refresh()
    setLight(document.documentElement.dataset.theme === 'light')
  }, [refresh])

  const save = useCallback(
    async (attempt: AttemptInput) => {
      try {
        const response = await fetch('/api/practice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(attempt),
        })
        if (!response.ok) throw new Error()
        setUnsaved(null)
        await refresh()
      } catch {
        setUnsaved(attempt)
        setHistoryError('Couldn’t save your latest attempt.')
      }
    },
    [refresh],
  )

  const onFinish = useCallback(
    (attempt: AttemptInput) => {
      if (history?.user) void save(attempt)
    },
    [history?.user, save],
  )

  const practice = usePractice(settings, onFinish)
  const active = practice.phase === 'active'
  const midi = useMidi(
    (source, note, on, time) => {
      if (on) practice.noteOn(source, note, time)
      else practice.noteOff(source)
    },
    () => practice.releaseMatching('midi:'),
  )
  const rhythmStart = active && settings.mode === 'rhythm' ? (practice.view?.startAt ?? null) : null
  const beat = useMetronome(settings.bpm, metro && rhythmStart === null, rhythmStart, settings.bars)

  function update(value: Partial<Settings>) {
    if (Object.entries(value).every(([key, next]) => settings[key as keyof Settings] === next))
      return
    practice.stop(active ? 'Settings changed. Press Start.' : undefined)
    setSettings((previous) => ({ ...previous, ...value }))
  }

  function changeTempo(bpm: number) {
    const value = Math.max(30, Math.min(240, bpm))
    if (settings.mode === 'rhythm') update({ bpm: value })
    else setSettings((previous) => ({ ...previous, bpm: value }))
  }

  function nextRoot() {
    update({ root: (settings.root + 1) % 12 })
  }

  function changeTheme() {
    setLight(!light)
    document.documentElement.dataset.theme = light ? 'dark' : 'light'
    try {
      localStorage.setItem('piano-theme', light ? 'dark' : 'light')
    } catch {
      /* Session theme still applies. */
    }
  }

  function shift(delta: number) {
    practice.releaseMatching('computer:')
    practice.releaseMatching('key:')
    setOctave((current) => Math.max(2, Math.min(4, current + delta)))
  }

  function toggleMetronome() {
    if (rhythmStart !== null) return
    if (metro) setMetro(false)
    else
      void audioContext()
        .then(() => setMetro(true))
        .catch(() => {})
  }

  function screenNote(source: string, note: number) {
    if (sound) void playNote(note).catch(() => {})
    if (settings.mode === 'chord' && active) practice.toggleSelected(note)
    else practice.noteOn(source, note)
  }

  const keyDown = useEffectEvent((event: KeyboardEvent) => {
    const target = event.target
    if (
      event.repeat ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      (target instanceof HTMLElement &&
        (target.isContentEditable || target.closest('input, select, textarea')))
    )
      return
    const key = event.key.toLowerCase()
    if (
      (key === ' ' || key === 'enter') &&
      target instanceof HTMLElement &&
      target.closest('button, summary, a, [role="tab"]')
    )
      return
    const index = computerKeys.indexOf(key)
    if (index >= 0) {
      const note = (octave + 1) * 12 + index
      if (sound) void playNote(note).catch(() => {})
      practice.noteOn(`computer:${event.code}`, note, event.timeStamp)
    } else if (key === ' ') {
      event.preventDefault()
      if (active) practice.stop()
      else if (!practice.pending) void practice.start()
    } else if (key === 'r' && active) void practice.start()
    else if (key === 'm') toggleMetronome()
    else if (key === 'h') setHints((value) => !value)
    else if (key === 'z' || key === 'x') shift(key === 'z' ? -1 : 1)
    else if (key === '?' || (key === 'escape' && showHelp)) setShowHelp((value) => !value)
    else if (key === 'enter' && practice.phase === 'complete') void practice.start()
    else if (key === 'n' && practice.phase === 'complete' && settings.mode !== 'rhythm') nextRoot()
    else if (['1', '2', '3', '4'].includes(key)) update({ mode: modes[Number(key) - 1].id })
  })
  const keyUp = useEffectEvent((event: KeyboardEvent) => practice.noteOff(`computer:${event.code}`))
  const releaseComputer = useEffectEvent(() => practice.releaseMatching('computer:'))
  useEffect(() => {
    const press = (event: KeyboardEvent) => keyDown(event)
    const release = (event: KeyboardEvent) => keyUp(event)
    const blur = () => releaseComputer()
    window.addEventListener('keydown', press)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', blur)
    }
  }, [])

  async function signIn() {
    try {
      const result = await authClient.signIn.social({
        provider: 'pocket-id',
        callbackURL: '/',
        errorCallbackURL: '/?signInError=1',
      })
      if (result.error) throw new Error()
    } catch {
      setHistoryError('Pocket ID sign-in could not start. Try again.')
    }
  }

  async function signOut() {
    try {
      const result = await authClient.signOut()
      if (result.error) throw new Error()
      setUnsaved(null)
      await refresh()
    } catch {
      setHistoryError('Couldn’t sign out. Try again.')
    }
  }

  useEffect(() => {
    const url = new URL(window.location.href)
    if (url.searchParams.has('signInError')) {
      setHistoryError('Pocket ID sign-in failed. Check the client’s callback and access settings.')
      url.searchParams.delete('signInError')
      window.history.replaceState(null, '', url)
    }
  }, [])

  const device = midi.inputs.find((input) => input.id === midi.selected)
  const notes = sequence(settings)
  const step = practice.view?.step ?? 0
  const targets =
    practice.phase === 'complete'
      ? []
      : settings.mode === 'chord'
        ? notes
        : notes.slice(step, step + 1)

  return (
    <>
      <header className="topbar">
        <div className="topbar-content">
          <div className="brand">
            <span className="brand-icon">
              <Piano size={22} />
            </span>
            <h1>Piano Practice</h1>
          </div>
          <div className="top-tools">
            {device ? (
              <label className="midi-device">
                <span className={`device-dot ${practice.pressed.length ? 'live' : ''}`} />
                <select
                  aria-label="MIDI input"
                  value={midi.selected}
                  onChange={(event) => midi.select(event.target.value)}
                >
                  {midi.inputs.map((input) => (
                    <option key={input.id} value={input.id}>
                      {input.name || 'MIDI keyboard'}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} />
              </label>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void midi.connect()}
                disabled={midi.status === 'connecting'}
                title={
                  midi.status === 'unsupported'
                    ? 'Use desktop Chrome over HTTPS or localhost, or play on-screen.'
                    : undefined
                }
              >
                <Cable />{' '}
                {midi.status === 'connecting'
                  ? 'Connecting…'
                  : midi.status === 'ready'
                    ? 'No keyboard found'
                    : midi.status === 'denied'
                      ? 'MIDI permission denied'
                      : midi.status === 'unsupported'
                        ? 'MIDI unavailable'
                        : 'Connect piano'}
              </Button>
            )}
            <div className="metronome-control">
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={metro ? 'Stop metronome' : 'Start metronome'}
                disabled={rhythmStart !== null}
                onClick={toggleMetronome}
              >
                {metro || rhythmStart !== null ? <Square /> : <Play />}
              </Button>
              <label>
                <input
                  aria-label="Tempo in beats per minute"
                  type="number"
                  value={tempoDraft ?? settings.bpm}
                  min={30}
                  max={240}
                  step={1}
                  onChange={(event) => {
                    const bpm = event.currentTarget.valueAsNumber
                    setTempoDraft(event.currentTarget.value)
                    if (Number.isInteger(bpm) && bpm >= 30 && bpm <= 240) changeTempo(bpm)
                  }}
                  onBlur={() => setTempoDraft(null)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.currentTarget.blur()
                  }}
                />
                <span>BPM</span>
              </label>
              <span className="beat-leds" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <i key={i} data-lit={i === beat} />
                ))}
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={light ? 'Use dark theme' : 'Use light theme'}
              onClick={changeTheme}
            >
              {light ? <Moon /> : <Sun />}
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Keyboard shortcuts"
              aria-expanded={showHelp}
              onClick={() => setShowHelp((value) => !value)}
            >
              <CircleHelp />
            </Button>
            {history?.user ? (
              <Button
                variant="outline"
                size="sm"
                aria-label="Sign out"
                title="Sign out"
                onClick={() => void signOut()}
              >
                <LogOut />
                <span className="account-name">{history.user.name}</span>
              </Button>
            ) : (
              history?.authEnabled && (
                <Button variant="outline" size="sm" onClick={() => void signIn()}>
                  <LogIn /> Sign in
                </Button>
              )
            )}
          </div>
        </div>
      </header>
      <main className="workspace">
        {showHelp && (
          <section className="panel shortcut-help" aria-label="Keyboard shortcuts">
            <strong>Keyboard shortcuts</strong>
            <span>
              <kbd>Space</kbd> Start or stop
            </span>
            <span>
              <kbd>R</kbd> Restart
            </span>
            <span>
              <kbd>M</kbd> Metronome
            </span>
            <span>
              <kbd>H</kbd> Hints
            </span>
            <span>
              <kbd>1</kbd>–<kbd>4</kbd> Exercise mode
            </span>
            <Button size="sm" variant="ghost" onClick={() => setShowHelp(false)}>
              Close
            </Button>
          </section>
        )}
        <div className="practice-grid">
          <Setup
            settings={settings}
            active={active}
            pending={practice.pending}
            change={update}
            start={() => void practice.start()}
            stop={() => practice.stop()}
          />
          <section className="panel stage" aria-label="Practice">
            <Tabs value={settings.mode} onValueChange={(value) => update({ mode: value as Mode })}>
              <TabsList className="mode-tabs" aria-label="Exercise modes">
                {modes.map(({ id, label, icon: Icon }) => (
                  <TabsTrigger key={id} value={id}>
                    <Icon /> {label}
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent value={settings.mode}>
                <PracticeStage
                  settings={settings}
                  practice={practice}
                  hints={hints}
                  beat={beat}
                  nextRoot={nextRoot}
                />
              </TabsContent>
            </Tabs>
          </section>
          <HistoryPanel
            history={history}
            error={historyError}
            retry={() => void (unsaved ? save(unsaved) : refresh())}
            signIn={() => void signIn()}
            load={update}
          />
          <Keyboard
            octave={octave}
            shift={shift}
            target={targets}
            pressed={practice.pressed}
            selected={practice.selected}
            marked={practice.marked}
            hints={hints}
            toggleHints={() => setHints((value) => !value)}
            sound={sound}
            toggleSound={() => setSound((value) => !value)}
            onNote={screenNote}
            onRelease={practice.noteOff}
          />
        </div>
      </main>
    </>
  )
}
