export const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ÁÀÂÃÉÊÍÓÔÕÚÜÇÈËÌÎÏÒÙÛÄÖÑ'
export const heights = [48, 44, 40, 36, 32, 28, 24, 20]
export const palettes = ['Warm', 'Cool', 'Multicolor'] as const
export type Palette = (typeof palettes)[number]
export type Font = 'sg1' | 'dm1'
export interface Spec {
  a: string
  b: string
  seed: number
  height: number
  font: Font
  palette: Palette
  surprise: boolean
}
export const initial: Spec = {
  a: 'CODE',
  b: 'ART',
  seed: 718,
  height: 40,
  font: 'sg1',
  palette: 'Warm',
  surprise: false,
}

export function normalize(raw: string) {
  const word = raw.normalize('NFC').trim().replace(/\s+/gu, ' ').toUpperCase().normalize('NFC')
  if (!word) throw new Error('Enter a word.')
  if ([...word].some((ch) => ch !== ' ' && !alphabet.includes(ch)))
    throw new Error('Use letters, Portuguese accents, digits and spaces only.')
  // All allowed characters are single graphemes after composition.
  if ([...word].length > 10) throw new Error('Use at most 10 characters, including spaces.')
  return word
}

export function encode(s: Spec) {
  const bytes = new TextEncoder().encode(
    JSON.stringify([1, s.a, s.b, s.seed, s.height, s.font, 1, s.palette, s.surprise]),
  )
  return (
    '#' +
    btoa(String.fromCharCode(...bytes))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '')
  )
}

export function decode(fragment: string): Spec | null {
  if (fragment.length > 2048 || !/^#[\w-]+$/.test(fragment)) return null
  try {
    const raw = atob(fragment.slice(1).replaceAll('-', '+').replaceAll('_', '/'))
    const value = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))),
    )
    if (!Array.isArray(value) || value.length !== 9) return null
    const [version, a, b, seed, height, font, algorithm, palette, surprise] = value
    if (
      version !== 1 ||
      algorithm !== 1 ||
      typeof a !== 'string' ||
      typeof b !== 'string' ||
      a !== normalize(a) ||
      b !== normalize(b) ||
      !Number.isInteger(seed) ||
      seed < 0 ||
      seed > 0xffffffff ||
      !heights.includes(height) ||
      !['sg1', 'dm1'].includes(font) ||
      !palettes.includes(palette) ||
      typeof surprise !== 'boolean'
    )
      return null
    const result = { a, b, seed, height, font, palette, surprise }
    return encode(result) === fragment ? result : null
  } catch {
    return null
  }
}
