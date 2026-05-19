// 12음 반음계 — 인덱스 0=C ... 11=B
export const CHROMATIC_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
export const CHROMATIC_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const

export type Semitone = number // 0..11 (modulo 12)

// 음 이름 → 반음 인덱스 ('C' → 0, 'F#' → 6, 'Bb' → 10)
// 대소문자 무관, # / b 양쪽 표기 지원, 'Gb' 같은 enharmonic 도 인식
export function noteToSemitone(note: string): Semitone {
  if (!note) return -1
  const n = note.trim()
  // 첫 글자 대문자 + 나머지 소문자
  const norm = n[0].toUpperCase() + n.slice(1)
  const i1 = CHROMATIC_SHARP.indexOf(norm as typeof CHROMATIC_SHARP[number])
  if (i1 >= 0) return i1
  const i2 = CHROMATIC_FLAT.indexOf(norm as typeof CHROMATIC_FLAT[number])
  if (i2 >= 0) return i2
  // 알려진 더블 알터레이션 ("Cbb", "B##") 등은 미지원 — -1 반환
  return -1
}

// 반음 인덱스 → 음 이름 (기본: 샵, preferFlats=true 면 플랫)
export function semitoneToNote(semi: Semitone, preferFlats = false): string {
  const idx = ((semi % 12) + 12) % 12
  return (preferFlats ? CHROMATIC_FLAT : CHROMATIC_SHARP)[idx]
}

// 줄 + 프렛 위치의 반음 인덱스
//   stringIdx: tuning array index (0=저음 6번줄, 5=고음 1번줄)
//   fret: 0(개방) ~ numFrets
//   tuning: 저음→고음 6음 (예: ['E','A','D','G','B','E'])
export function fretSemitone(stringIdx: number, fret: number, tuning: string[]): Semitone {
  const open = noteToSemitone(tuning[stringIdx])
  if (open < 0) return -1
  return (open + fret) % 12
}

// 두 음 사이의 반음 차이 (0..11)
export function intervalSemitones(from: string, to: string): Semitone {
  const a = noteToSemitone(from)
  const b = noteToSemitone(to)
  if (a < 0 || b < 0) return -1
  return ((b - a) % 12 + 12) % 12
}
