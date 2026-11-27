import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  beatsFor,
  chordMatches,
  closestBeat,
  defaults,
  sequence,
} from '../src/practice/exercises.ts'

test('Lydian raises scale degree four and changes direction at the top', () => {
  assert.deepEqual(
    sequence({ ...defaults, scale: 'Lydian' }),
    [48, 50, 52, 54, 55, 57, 59, 60, 59, 57, 55, 54, 52, 50, 48],
  )
})

test('classical melodic minor descends as natural minor across octaves', () => {
  const notes = sequence({ ...defaults, scale: 'Melodic minor', octaves: 2, direction: 'Down' })
  assert.deepEqual(notes, [72, 70, 68, 67, 65, 63, 62, 60, 58, 56, 55, 53, 51, 50, 48])
})

test('inversions use the bass and accept octave doublings or open voicings', () => {
  const target = sequence({ ...defaults, mode: 'chord', chord: 'Dominant 7', inversion: 2 })
  assert.deepEqual(target, [55, 58, 60, 64])
  assert.equal(chordMatches(target, [43, 52, 60, 70, 79]), true)
  assert.equal(chordMatches(target, [48, 55, 58, 64]), false)
  assert.equal(chordMatches(target, [43, 52, 60, 70, 73]), false)
})

test('rhythm grading matches each subdivision at most once', () => {
  const beats = beatsFor({ ...defaults, pattern: 'Triplets', bars: 2 })
  assert.equal(beats.length, 24)
  assert.equal(beats[12], 4)
  assert.equal(closestBeat(beats, 310, 750, {}), 1)
  assert.equal(closestBeat(beats, 310, 750, { 1: true }), -1)
})
