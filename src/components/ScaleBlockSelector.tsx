import type { ScaleBlock } from '../theory/scales'

export type BlockMode = 'all' | 'block' | 'range'

interface ScaleBlockSelectorProps {
  mode: BlockMode
  blocks: ScaleBlock[]
  selectedBlockId: number | null
  rangeStart: number
  rangeEnd: number
  numFrets: number
  onModeChange: (m: BlockMode) => void
  onSelectBlock: (id: number) => void
  onRangeStartChange: (n: number) => void
  onRangeEndChange: (n: number) => void
}

export function ScaleBlockSelector({
  mode,
  blocks,
  selectedBlockId,
  rangeStart,
  rangeEnd,
  numFrets,
  onModeChange,
  onSelectBlock,
  onRangeStartChange,
  onRangeEndChange,
}: ScaleBlockSelectorProps) {
  return (
    <div>
      <div className="mode-toggle" style={{ marginBottom: 12 }}>
        <button
          type="button"
          className={mode === 'all' ? 'btn-mode btn-mode-active' : 'btn-mode'}
          onClick={() => onModeChange('all')}
        >
          전체
        </button>
        <button
          type="button"
          className={mode === 'block' ? 'btn-mode btn-mode-active' : 'btn-mode'}
          onClick={() => onModeChange('block')}
          disabled={blocks.length === 0}
        >
          박스
        </button>
        <button
          type="button"
          className={mode === 'range' ? 'btn-mode btn-mode-active' : 'btn-mode'}
          onClick={() => onModeChange('range')}
        >
          범위
        </button>
      </div>

      {mode === 'block' && (
        <div className="block-chips">
          {blocks.length === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>
              계산된 박스가 없습니다.
            </p>
          ) : (
            blocks.map(b => (
              <button
                key={b.id}
                type="button"
                className={selectedBlockId === b.id ? 'btn-chip btn-chip-active' : 'btn-chip'}
                onClick={() => onSelectBlock(b.id)}
                title={`${b.anchorDegree} 앵커 · 프렛 ${b.startFret}-${b.endFret}`}
              >
                <span style={{ fontWeight: 800 }}>{b.label}</span>
                <span style={{ marginLeft: 6, opacity: 0.75 }}>
                  ({b.anchorDegree}) {b.startFret}-{b.endFret}
                </span>
              </button>
            ))
          )}
        </div>
      )}

      {mode === 'range' && (
        <div className="range-controls">
          <div className="range-row">
            <label className="label">시작 프렛: <strong style={{ color: 'var(--accent)' }}>{rangeStart}</strong></label>
            <input
              type="range"
              min={1}
              max={numFrets}
              value={rangeStart}
              onChange={e => {
                const v = Number(e.target.value)
                onRangeStartChange(v)
                if (v > rangeEnd) onRangeEndChange(v)
              }}
              className="range-slider"
            />
          </div>
          <div className="range-row">
            <label className="label">끝 프렛: <strong style={{ color: 'var(--accent)' }}>{rangeEnd}</strong></label>
            <input
              type="range"
              min={1}
              max={numFrets}
              value={rangeEnd}
              onChange={e => {
                const v = Number(e.target.value)
                onRangeEndChange(v)
                if (v < rangeStart) onRangeStartChange(v)
              }}
              className="range-slider"
            />
          </div>
          <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '4px 0 0' }}>
            프렛 {rangeStart} ~ {rangeEnd} 범위만 강조 (밖은 흐리게)
          </p>
        </div>
      )}
    </div>
  )
}
