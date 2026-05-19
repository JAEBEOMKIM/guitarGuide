import { fretSemitone, noteToSemitone, semitoneToNote, type Semitone } from './notes'
import type { Position } from './scales'

export interface ChordDef {
  suffix: string         // 접미어 ('', 'm', 'maj7', 'dim7' ...)
  name: string           // 표시명 ('Major', 'Minor 7' ...)
  intervals: number[]    // 반음 간격 (루트 기준)
  degrees: string[]      // 음도 라벨 (intervals 와 같은 길이)
}

// suffix 는 대소문자 구분 — 'maj7' 와 'Maj7' 구분 위해 정확한 매칭 필요
// 정렬: suffix 길이 내림차순 (긴 것 먼저 매칭) — parseChord 에서 사용
export const CHORDS: Record<string, ChordDef> = {
  '':      { suffix: '',      name: 'Major',           intervals: [0, 4, 7],            degrees: ['1', '3', '5'] },
  'm':     { suffix: 'm',     name: 'Minor',           intervals: [0, 3, 7],            degrees: ['1', 'b3', '5'] },
  '5':     { suffix: '5',     name: 'Power (5)',       intervals: [0, 7],               degrees: ['1', '5'] },
  '7':     { suffix: '7',     name: 'Dominant 7',      intervals: [0, 4, 7, 10],        degrees: ['1', '3', '5', 'b7'] },
  'maj7':  { suffix: 'maj7',  name: 'Major 7',         intervals: [0, 4, 7, 11],        degrees: ['1', '3', '5', '7'] },
  'M7':    { suffix: 'M7',    name: 'Major 7',         intervals: [0, 4, 7, 11],        degrees: ['1', '3', '5', '7'] }, // alias
  'm7':    { suffix: 'm7',    name: 'Minor 7',         intervals: [0, 3, 7, 10],        degrees: ['1', 'b3', '5', 'b7'] },
  'mM7':   { suffix: 'mM7',   name: 'Minor Major 7',   intervals: [0, 3, 7, 11],        degrees: ['1', 'b3', '5', '7'] },
  'dim':   { suffix: 'dim',   name: 'Diminished',      intervals: [0, 3, 6],            degrees: ['1', 'b3', 'b5'] },
  'dim7':  { suffix: 'dim7',  name: 'Diminished 7',    intervals: [0, 3, 6, 9],         degrees: ['1', 'b3', 'b5', 'bb7'] },
  'm7b5':  { suffix: 'm7b5',  name: 'Half-Diminished', intervals: [0, 3, 6, 10],        degrees: ['1', 'b3', 'b5', 'b7'] },
  'aug':   { suffix: 'aug',   name: 'Augmented',       intervals: [0, 4, 8],            degrees: ['1', '3', '#5'] },
  '7#5':   { suffix: '7#5',   name: 'Dominant 7♯5',    intervals: [0, 4, 8, 10],        degrees: ['1', '3', '#5', 'b7'] },
  '7b5':   { suffix: '7b5',   name: 'Dominant 7♭5',    intervals: [0, 4, 6, 10],        degrees: ['1', '3', 'b5', 'b7'] },
  'sus2':  { suffix: 'sus2',  name: 'Suspended 2',     intervals: [0, 2, 7],            degrees: ['1', '2', '5'] },
  'sus4':  { suffix: 'sus4',  name: 'Suspended 4',     intervals: [0, 5, 7],            degrees: ['1', '4', '5'] },
  '7sus4': { suffix: '7sus4', name: 'Dominant 7sus4',  intervals: [0, 5, 7, 10],        degrees: ['1', '4', '5', 'b7'] },
  '6':     { suffix: '6',     name: 'Major 6',         intervals: [0, 4, 7, 9],         degrees: ['1', '3', '5', '6'] },
  'm6':    { suffix: 'm6',    name: 'Minor 6',         intervals: [0, 3, 7, 9],         degrees: ['1', 'b3', '5', '6'] },
  '6/9':   { suffix: '6/9',   name: '6/9',             intervals: [0, 4, 7, 9, 14],     degrees: ['1', '3', '5', '6', '9'] },
  '9':     { suffix: '9',     name: 'Dominant 9',      intervals: [0, 4, 7, 10, 14],    degrees: ['1', '3', '5', 'b7', '9'] },
  'maj9':  { suffix: 'maj9',  name: 'Major 9',         intervals: [0, 4, 7, 11, 14],    degrees: ['1', '3', '5', '7', '9'] },
  'm9':    { suffix: 'm9',    name: 'Minor 9',         intervals: [0, 3, 7, 10, 14],    degrees: ['1', 'b3', '5', 'b7', '9'] },
  'add9':  { suffix: 'add9',  name: 'Add 9',           intervals: [0, 4, 7, 14],        degrees: ['1', '3', '5', '9'] },
  'madd9': { suffix: 'madd9', name: 'Minor Add 9',     intervals: [0, 3, 7, 14],        degrees: ['1', 'b3', '5', '9'] },
  '11':    { suffix: '11',    name: 'Dominant 11',     intervals: [0, 4, 7, 10, 14, 17], degrees: ['1', '3', '5', 'b7', '9', '11'] },
  '13':    { suffix: '13',    name: 'Dominant 13',     intervals: [0, 4, 7, 10, 14, 21], degrees: ['1', '3', '5', 'b7', '9', '13'] },
}

// 길이 내림차순 정렬된 suffix 목록 (긴 매칭 우선)
const SUFFIXES_BY_LENGTH = Object.keys(CHORDS)
  .filter(s => s.length > 0)
  .sort((a, b) => b.length - a.length)

export interface ParsedChord {
  root: string         // 'C', 'F#', 'Bb' 등
  suffix: string       // 'maj7', 'm7b5' 등 — '' 면 Major
  def: ChordDef
}

// 'Gmaj7' → {root:'G', suffix:'maj7'}, 'Bbm7b5' → {root:'Bb', suffix:'m7b5'}
export function parseChord(input: string): ParsedChord | null {
  if (!input) return null
  const trimmed = input.trim()
  // root 추출: A~G + 옵션 # 또는 b
  const match = /^([A-Ga-g])([#b]?)(.*)$/.exec(trimmed)
  if (!match) return null
  const root = match[1].toUpperCase() + match[2]
  const remainder = match[3]

  // root 자체가 유효한지 검사
  if (noteToSemitone(root) < 0) return null

  // suffix 매칭 — 빈문자열(Major) 도 포함하지만 길이가 0 이라 마지막 fallback
  if (remainder === '') {
    return { root, suffix: '', def: CHORDS[''] }
  }

  // 정확 매칭 우선 (긴 suffix 부터 검사)
  for (const sfx of SUFFIXES_BY_LENGTH) {
    if (remainder === sfx) {
      return { root, suffix: sfx, def: CHORDS[sfx] }
    }
  }
  return null
}

// 코드의 모든 음 위치 산출 (scalePositions 와 동일 형식)
export function chordPositions(
  root: string,
  suffix: string,
  tuning: string[],
  numFrets: number,
  preferFlats = false,
): Position[] {
  const def = CHORDS[suffix]
  if (!def) return []
  const rootSemi = noteToSemitone(root)
  if (rootSemi < 0) return []

  // semitone(0..11) → degree 문자열 매핑 (옥타브 이상 인터벌도 mod 12)
  const semiToDegree = new Map<Semitone, string>()
  for (let i = 0; i < def.intervals.length; i++) {
    const s = (rootSemi + def.intervals[i]) % 12
    // 같은 semitone 이 이미 매핑됐으면 기존 유지 (낮은 인터벌 = 더 기본적인 음)
    if (!semiToDegree.has(s)) {
      semiToDegree.set(s, def.degrees[i])
    }
  }

  const result: Position[] = []
  for (let s = 0; s < tuning.length; s++) {
    for (let f = 0; f <= numFrets; f++) {
      const semi = fretSemitone(s, f, tuning)
      const deg = semiToDegree.get(semi)
      if (deg !== undefined) {
        result.push({
          stringIdx: s,
          fret: f,
          semitone: semi,
          degree: deg,
          noteName: semitoneToNote(semi, preferFlats),
          isRoot: semi === rootSemi,
        })
      }
    }
  }
  return result
}
