interface DisplayOptionsProps {
  labelMode: 'degree' | 'note' | 'both'
  preferFlats: boolean
  highlightRoot: boolean
  showOpenNotes: boolean
  numFrets: number
  onLabelModeChange: (m: 'degree' | 'note' | 'both') => void
  onPreferFlatsChange: (v: boolean) => void
  onHighlightRootChange: (v: boolean) => void
  onShowOpenNotesChange: (v: boolean) => void
  onNumFretsChange: (n: number) => void
}

const LABEL_OPTIONS = [
  { v: 'degree' as const, label: '음도', title: '음도 (1, b3, 5, b7 …)' },
  { v: 'note' as const, label: '음명', title: '음명 (C, D#, Eb …)' },
  { v: 'both' as const, label: '둘 다', title: '음도 + 음명' },
]

const FRET_COUNT_OPTIONS = [12, 15, 17, 19, 22, 24]

export function DisplayOptions({
  labelMode,
  preferFlats,
  highlightRoot,
  showOpenNotes,
  numFrets,
  onLabelModeChange,
  onPreferFlatsChange,
  onHighlightRootChange,
  onShowOpenNotesChange,
  onNumFretsChange,
}: DisplayOptionsProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div>
        <label className="label">라벨</label>
        <div style={{ display: 'flex', gap: '6px' }}>
          {LABEL_OPTIONS.map(opt => {
            const active = labelMode === opt.v
            return (
              <button
                key={opt.v}
                type="button"
                onClick={() => onLabelModeChange(opt.v)}
                title={opt.title}
                aria-pressed={active}
                className={active ? 'btn-toggle btn-toggle-active' : 'btn-toggle'}
                style={{ flex: 1 }}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
        <label className="checkbox-row">
          <input type="checkbox" checked={preferFlats} onChange={e => onPreferFlatsChange(e.target.checked)} />
          플랫 (♭) 표기
        </label>
        <label className="checkbox-row">
          <input type="checkbox" checked={highlightRoot} onChange={e => onHighlightRootChange(e.target.checked)} />
          루트 강조
        </label>
        <label className="checkbox-row">
          <input type="checkbox" checked={showOpenNotes} onChange={e => onShowOpenNotesChange(e.target.checked)} />
          개방현 표시
        </label>
      </div>

      <div>
        <label className="label">프렛 수</label>
        <select className="input" value={numFrets} onChange={e => onNumFretsChange(Number(e.target.value))}>
          {FRET_COUNT_OPTIONS.map(n => (<option key={n} value={n}>{n} 프렛</option>))}
        </select>
      </div>
    </div>
  )
}
