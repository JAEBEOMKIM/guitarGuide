import { useMemo } from 'react'
import { parseChord } from '../theory/chords'

interface ChordSearchProps {
  value: string
  onChange: (value: string) => void
}

const PRESET_CHORDS = ['C', 'Am', 'Em', 'G', 'D', 'Gmaj7', 'Dm7', 'F#dim', 'Bbm7b5', 'Csus4', 'C7', 'Cadd9']

export function ChordSearch({ value, onChange }: ChordSearchProps) {
  const parsed = useMemo(() => parseChord(value), [value])
  const isValid = parsed !== null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <label className="label">코드 입력</label>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <input
          className="input"
          type="text"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder="예: Cmaj7, Am, Bbm7b5, F#dim"
          style={{ flex: 1, fontFamily: 'ui-monospace, monospace' }}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
        />
        <span
          className={isValid ? 'chip-success' : 'chip-error'}
          style={{ whiteSpace: 'nowrap' }}
        >
          {isValid
            ? `${parsed.root}${parsed.suffix} · ${parsed.def.name}`
            : value ? '유효하지 않음' : '입력 대기'}
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '2px' }}>
        {PRESET_CHORDS.map(c => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            className={value === c ? 'btn-chip btn-chip-active' : 'btn-chip'}
          >
            {c}
          </button>
        ))}
      </div>

      {!isValid && value && (
        <p style={{ margin: 0, fontSize: '12px', color: 'var(--danger)' }}>
          코드 파싱 실패 — 지원되는 접미어: <code>(none) m 5 7 maj7 m7 mM7 dim dim7 m7b5 aug 7#5 7b5 sus2 sus4 7sus4 6 m6 6/9 9 maj9 m9 add9 madd9 11 13</code>
        </p>
      )}
    </div>
  )
}
