import { z } from 'zod'
import { chords, directions, patterns, scales } from './exercises'
import type { Chord, Pattern, Scale } from './exercises'

export const attemptInput = z.object({
  id: z.uuid(),
  settings: z
    .object({
      mode: z.enum(['scale', 'chord', 'rhythm', 'lick']),
      root: z.number().int().min(0).max(11),
      scale: z.enum(Object.keys(scales) as Scale[]),
      chord: z.enum(Object.keys(chords) as Chord[]),
      inversion: z.number().int().min(0).max(3),
      direction: z.enum(directions),
      octaves: z.union([z.literal(1), z.literal(2)]),
      pattern: z.enum(Object.keys(patterns) as Pattern[]),
      bars: z.union([z.literal(1), z.literal(2), z.literal(4)]),
      bpm: z.number().int().min(30).max(240),
    })
    .refine((settings) => settings.inversion < chords[settings.chord].length),
  correct: z.number().int().min(0).max(1000),
  mistakes: z.number().int().min(0).max(10000),
  elapsedMs: z.number().int().min(0).max(86_400_000),
})
export type AttemptInput = z.infer<typeof attemptInput>
export type Attempt = AttemptInput & { createdAt: string }
export type History = {
  authEnabled: boolean
  user: { name: string } | null
  attempts: Attempt[]
}
