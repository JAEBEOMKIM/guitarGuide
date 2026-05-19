import { fretSemitone, noteToSemitone, semitoneToNote, type Semitone } from './notes'

export interface ScaleDef {
  id: string
  name: string
  intervals: number[]    // 반음 간격 (루트 기준)
  degrees: string[]      // 표시 음도 (intervals 와 같은 길이)
}

export const SCALES: Record<string, ScaleDef> = {
  'major':            { id: 'major',            name: 'Major (Ionian)',   intervals: [0, 2, 4, 5, 7, 9, 11], degrees: ['1', '2', '3', '4', '5', '6', '7'] },
  'natural-minor':    { id: 'natural-minor',    name: 'Natural Minor',    intervals: [0, 2, 3, 5, 7, 8, 10], degrees: ['1', '2', 'b3', '4', '5', 'b6', 'b7'] },
  'harmonic-minor':   { id: 'harmonic-minor',   name: 'Harmonic Minor',   intervals: [0, 2, 3, 5, 7, 8, 11], degrees: ['1', '2', 'b3', '4', '5', 'b6', '7'] },
  'melodic-minor':    { id: 'melodic-minor',    name: 'Melodic Minor',    intervals: [0, 2, 3, 5, 7, 9, 11], degrees: ['1', '2', 'b3', '4', '5', '6', '7'] },
  'pentatonic-major': { id: 'pentatonic-major', name: 'Major Pentatonic', intervals: [0, 2, 4, 7, 9],         degrees: ['1', '2', '3', '5', '6'] },
  'pentatonic-minor': { id: 'pentatonic-minor', name: 'Minor Pentatonic', intervals: [0, 3, 5, 7, 10],        degrees: ['1', 'b3', '4', '5', 'b7'] },
  'blues':            { id: 'blues',            name: 'Blues',            intervals: [0, 3, 5, 6, 7, 10],     degrees: ['1', 'b3', '4', 'b5', '5', 'b7'] },
  'dorian':           { id: 'dorian',           name: 'Dorian',           intervals: [0, 2, 3, 5, 7, 9, 10], degrees: ['1', '2', 'b3', '4', '5', '6', 'b7'] },
  'phrygian':         { id: 'phrygian',         name: 'Phrygian',         intervals: [0, 1, 3, 5, 7, 8, 10], degrees: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'] },
  'lydian':           { id: 'lydian',           name: 'Lydian',           intervals: [0, 2, 4, 6, 7, 9, 11], degrees: ['1', '2', '3', '#4', '5', '6', '7'] },
  'mixolydian':       { id: 'mixolydian',       name: 'Mixolydian',       intervals: [0, 2, 4, 5, 7, 9, 10], degrees: ['1', '2', '3', '4', '5', '6', 'b7'] },
  'locrian':          { id: 'locrian',          name: 'Locrian',          intervals: [0, 1, 3, 5, 6, 8, 10], degrees: ['1', 'b2', 'b3', '4', 'b5', 'b6', 'b7'] },
}

export const SCALE_OPTIONS: ScaleDef[] = Object.values(SCALES)

export interface Position {
  stringIdx: number       // 0=저음 6번줄 .. 5=고음 1번줄 (tuning array index)
  fret: number            // 0=개방
  semitone: Semitone      // 0..11
  degree: string          // '1', 'b3', '5' 등
  noteName: string        // 'C', 'D#', 'Eb' 등
  isRoot: boolean
}

// 스케일 박스(포지션)
export interface ScaleBlock {
  id: string              // 'auto-0', 'auto-1', ... 또는 'user-<timestamp>'
  label: string           // 'Box 1' 등 — 사용자가 수정 가능
  startFret: number       // 윈도우 시작 (1 이상)
  endFret: number         // 윈도우 끝 (포함)
  /** 박스 범위 안의 음 중 사용자가 제외한 것 — 'stringIdx-fret' 키 */
  excludedNotes: string[]
  /** 'auto' = 자동 생성, 'user' = 사용자 추가/편집 */
  origin: 'auto' | 'user'
  anchorDegree?: string   // auto 박스용 메타 — 앵커 음도 ('1', 'b3' 등)
  anchorFret?: number     // auto 박스용 메타 — 저음현 앵커 프렛
}

// 사용자 박스 ID 생성
export function makeUserBlockId(): string {
  return `user-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`
}

// (stringIdx, fret) → excludedNotes 키
export function noteKey(stringIdx: number, fret: number): string {
  return `${stringIdx}-${fret}`
}

// 스케일 박스 자동 산출
//   각 스케일 음마다 저음현(stringIdx=0)에서 가장 낮은 프렛을 찾아
//   그 음을 박스의 좌측 앵커로 삼고 width 만큼 우측으로 확장.
//   펜타토닉/블루스(5~6음) → 5박스, 다이아토닉(7음) → 7박스 가능 (보통 5박스로 압축).
export function computeScaleBlocks(
  root: string,
  scaleId: string,
  tuning: string[],
  numFrets: number,
  blockWidth?: number,
): ScaleBlock[] {
  const def = SCALES[scaleId]
  if (!def) return []
  const rootSemi = noteToSemitone(root)
  if (rootSemi < 0) return []

  // 음수: 펜타/블루스(<=6) → width 4, 다이아토닉(7) → width 5
  const width = blockWidth ?? (def.intervals.length <= 5 ? 4 : 5)

  const lowOpen = noteToSemitone(tuning[0])
  if (lowOpen < 0) return []

  // 각 스케일 도(degree) 마다 저음현에서 가장 낮은 프렛 (1 이상) 검색
  // 개방현(0) 은 박스 왼쪽 경계로 잡지 않음 — 박스는 항상 fret>=1 에서 시작
  const anchors: { fret: number; degree: string }[] = []
  for (let i = 0; i < def.intervals.length; i++) {
    const targetSemi = (rootSemi + def.intervals[i]) % 12
    for (let f = 1; f <= numFrets; f++) {
      const semi = (lowOpen + f) % 12
      if (semi === targetSemi) {
        anchors.push({ fret: f, degree: def.degrees[i] })
        break
      }
    }
  }

  // 시작 프렛 기준 정렬
  anchors.sort((a, b) => a.fret - b.fret)

  // 박스 윈도우 생성 — 끝 프렛은 numFrets 로 클램프
  const blocks: ScaleBlock[] = anchors.map((a, idx) => {
    const start = Math.max(1, a.fret)
    const end = Math.min(numFrets, start + width - 1)
    return {
      id: `auto-${idx}`,
      label: `Box ${idx + 1}`,
      startFret: start,
      endFret: end,
      excludedNotes: [],
      origin: 'auto',
      anchorDegree: a.degree,
      anchorFret: a.fret,
    }
  })

  return blocks
}

// 스케일에 속한 모든 (string, fret) 위치 산출
export function scalePositions(
  root: string,
  scaleId: string,
  tuning: string[],
  numFrets: number,
  preferFlats = false,
): Position[] {
  const def = SCALES[scaleId]
  if (!def) return []
  const rootSemi = noteToSemitone(root)
  if (rootSemi < 0) return []

  // semitone(0..11) → degree 문자열 매핑
  const semiToDegree = new Map<number, string>()
  for (let i = 0; i < def.intervals.length; i++) {
    const s = (rootSemi + def.intervals[i]) % 12
    semiToDegree.set(s, def.degrees[i])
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
