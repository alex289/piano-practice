export const roots = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const
export const scales = {
  Major: [0, 2, 4, 5, 7, 9, 11],
  'Natural minor': [0, 2, 3, 5, 7, 8, 10],
  'Harmonic minor': [0, 2, 3, 5, 7, 8, 11],
  'Melodic minor': [0, 2, 3, 5, 7, 9, 11],
  Dorian: [0, 2, 3, 5, 7, 9, 10],
  Phrygian: [0, 1, 3, 5, 7, 8, 10],
  Lydian: [0, 2, 4, 6, 7, 9, 11],
  Mixolydian: [0, 2, 4, 5, 7, 9, 10],
  'Aeolian (natural minor)': [0, 2, 3, 5, 7, 8, 10],
  Locrian: [0, 1, 3, 5, 6, 8, 10],
  'Major pentatonic': [0, 2, 4, 7, 9],
  Blues: [0, 3, 5, 6, 7, 10],
} as const
export const chords = {
  Major: [0, 4, 7],
  Minor: [0, 3, 7],
  Diminished: [0, 3, 6],
  'Major 7': [0, 4, 7, 11],
  'Dominant 7': [0, 4, 7, 10],
  'Minor 7': [0, 3, 7, 10],
} as const
export const patterns = {
  'Quarter notes': [0, 1, 2, 3],
  'Eighth notes': [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
  Triplets: Array.from({ length: 12 }, (_, i) => i / 3),
  Syncopation: [0, 0.5, 1.5, 2, 3.5],
} as const
export const inversions = [
  'Root position',
  '1st inversion',
  '2nd inversion',
  '3rd inversion',
] as const
export const directions = ['Up & down', 'Up', 'Down'] as const

export type Mode = 'scale' | 'chord' | 'rhythm' | 'lick'
export type Scale = keyof typeof scales
export type Chord = keyof typeof chords
export type Pattern = keyof typeof patterns
export type Settings = {
  mode: Mode
  root: number
  scale: Scale
  chord: Chord
  inversion: number
  direction: (typeof directions)[number]
  octaves: 1 | 2
  pattern: Pattern
  bars: 1 | 2 | 4
  bpm: number
}
export const defaults: Settings = {
  mode: 'scale',
  root: 0,
  scale: 'Major',
  chord: 'Major',
  inversion: 0,
  direction: 'Up & down',
  octaves: 1,
  pattern: 'Quarter notes',
  bars: 2,
  bpm: 80,
}

export const pitchClass = (midi: number) => ((midi % 12) + 12) % 12
export const noteName = (midi: number) => `${roots[pitchClass(midi)]}${Math.floor(midi / 12) - 1}`

export function sequence(settings: Settings): number[] {
  // Two octaves always fit the same three-octave practice keyboard.
  const root = 48 + settings.root
  if (settings.mode === 'chord') {
    return chords[settings.chord]
      .map((offset, i) => root + offset + (i < settings.inversion ? 12 : 0))
      .sort((a, b) => a - b)
  }
  if (settings.mode === 'lick') return [7, 10, 12, 15, 14, 12, 10, 7, 0].map((x) => root + x)
  if (settings.mode === 'rhythm') return []
  const scale = scales[settings.scale]
  const up = Array.from({ length: settings.octaves }, (_, octave) =>
    scale.map((x) => root + x + octave * 12),
  ).flat()
  up.push(root + settings.octaves * 12)
  const descending =
    settings.scale === 'Melodic minor'
      ? Array.from({ length: settings.octaves }, (_, i) =>
          scales['Natural minor'].map((x) => root + x + i * 12),
        )
          .flat()
          .reverse()
      : up.slice(0, -1).reverse()
  if (settings.direction === 'Down') return [up[up.length - 1], ...descending]
  if (settings.direction === 'Up') return up
  return [...up, ...descending]
}

export function chordMatches(target: number[], played: Iterable<number>) {
  const notes = [...played].sort((a, b) => a - b)
  const classes = new Set(notes.map(pitchClass))
  return (
    classes.size === target.length &&
    pitchClass(notes[0]) === pitchClass(target[0]) &&
    target.every((note) => classes.has(pitchClass(note)))
  )
}

export function beatsFor(settings: Settings) {
  return Array.from({ length: settings.bars }, (_, bar) =>
    patterns[settings.pattern].map((beat) => beat + bar * 4),
  ).flat()
}

export function closestBeat(
  beats: number[],
  elapsed: number,
  beatMs: number,
  graded: Record<number, boolean>,
) {
  let index = -1
  let distance = Math.min(beatMs / 7, 160)
  for (let i = 0; i < beats.length; i++) {
    const diff = Math.abs(elapsed - beats[i] * beatMs)
    if (!(i in graded) && diff <= distance) {
      index = i
      distance = diff
    }
  }
  return index
}

export function titleFor(settings: Settings) {
  const root = roots[settings.root]
  switch (settings.mode) {
    case 'scale':
      return `${root} ${settings.scale}`
    case 'chord':
      return `${root} ${settings.chord}`
    case 'rhythm':
      return settings.pattern
    case 'lick':
      return `${root} blues turnaround`
  }
}

export function detailFor(settings: Settings) {
  switch (settings.mode) {
    case 'scale':
      return `${settings.direction} · ${settings.octaves} ${settings.octaves === 1 ? 'octave' : 'octaves'}`
    case 'chord':
      return inversions[settings.inversion]
    case 'rhythm':
      return `${settings.bars} ${settings.bars === 1 ? 'bar' : 'bars'} · ${settings.bpm} BPM`
    case 'lick':
      return 'Transposable blues phrase'
  }
}

export function accuracy(correct: number, mistakes: number) {
  return correct + mistakes ? Math.round((100 * correct) / (correct + mistakes)) : 0
}
