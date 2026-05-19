import { useRef } from 'react'
import type { ScaleBlock } from '../theory/scales'

export type BlockMode = 'all' | 'block' | 'range'

interface ScaleBlockSelectorProps {
  mode: BlockMode
  blocks: ScaleBlock[]
  selectedBlockId: string | null
  editingBlockId: string | null
  rangeStart: number
  rangeEnd: number
  numFrets: number
  onModeChange: (m: BlockMode) => void
  onSelectBlock: (id: string) => void
  onRangeStartChange: (n: number) => void
  onRangeEndChange: (n: number) => void
  onStartEdit: (id: string) => void
  onStopEdit: () => void
  onUpdateBlock: (id: string, patch: Partial<ScaleBlock>) => void
  onAddBlock: () => void
  onDeleteBlock: (id: string) => void
  onExportJSON: () => void
  onImportJSON: (file: File) => void
}

export function ScaleBlockSelector({
  mode,
  blocks,
  selectedBlockId,
  editingBlockId,
  rangeStart,
  rangeEnd,
  numFrets,
  onModeChange,
  onSelectBlock,
  onRangeStartChange,
  onRangeEndChange,
  onStartEdit,
  onStopEdit,
  onUpdateBlock,
  onAddBlock,
  onDeleteBlock,
  onExportJSON,
  onImportJSON,
}: ScaleBlockSelectorProps) {
  const fileRef = useRef<HTMLInputElement>(null)

  const editing = editingBlockId ? blocks.find(b => b.id === editingBlockId) : null

  const handleImportClick = () => fileRef.current?.click()
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) onImportJSON(f)
    e.target.value = ''  // 같은 파일 재선택 가능하게
  }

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
        <>
          <div className="block-chips">
            {blocks.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--on-surface-variant)', margin: 0 }}>
                계산된 박스가 없습니다. "+ 박스 추가" 로 새로 만들어 보세요.
              </p>
            ) : (
              blocks.map(b => {
                const isSelected = selectedBlockId === b.id
                const isEditing = editingBlockId === b.id
                return (
                  <button
                    key={b.id}
                    type="button"
                    className={
                      (isSelected ? 'btn-chip btn-chip-active' : 'btn-chip') +
                      (isEditing ? ' btn-chip-editing' : '')
                    }
                    onClick={() => onSelectBlock(b.id)}
                    title={`${b.startFret}-${b.endFret} 프렛${b.origin === 'user' ? ' · 사용자' : ''}`}
                  >
                    <span style={{ fontWeight: 800 }}>{b.label}</span>
                    <span style={{ marginLeft: 6, opacity: 0.75 }}>
                      {b.startFret}-{b.endFret}
                    </span>
                    {b.origin === 'user' && (
                      <span style={{ marginLeft: 4, fontSize: 10, opacity: 0.7 }}>★</span>
                    )}
                  </button>
                )
              })
            )}
          </div>

          <div className="block-actions">
            <button type="button" className="btn-action" onClick={onAddBlock}>
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>add</span>
              박스 추가
            </button>
            {selectedBlockId && !editingBlockId && (
              <button type="button" className="btn-action" onClick={() => onStartEdit(selectedBlockId)}>
                <span className="material-symbols-outlined" style={{ fontSize: 16 }}>edit</span>
                선택 박스 편집
              </button>
            )}
          </div>

          {/* ── 편집 패널 ───────────────────────────── */}
          {editing && (
            <div className="block-editor">
              <div className="editor-header">
                <span className="editor-title">
                  <span className="material-symbols-outlined" style={{ fontSize: 18, color: 'var(--primary)' }}>edit</span>
                  박스 편집
                </span>
                <button type="button" className="icon-btn" onClick={onStopEdit} aria-label="편집 종료">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div className="editor-row">
                <label className="label">이름</label>
                <input
                  className="input"
                  type="text"
                  value={editing.label}
                  onChange={e => onUpdateBlock(editing.id, { label: e.target.value })}
                  placeholder="박스 이름"
                  maxLength={40}
                />
              </div>

              <div className="editor-row">
                <label className="label">
                  시작 프렛: <strong style={{ color: 'var(--primary)' }}>{editing.startFret}</strong>
                </label>
                <input
                  type="range"
                  min={1}
                  max={numFrets}
                  value={editing.startFret}
                  onChange={e => {
                    const v = Number(e.target.value)
                    const patch: Partial<ScaleBlock> = { startFret: v }
                    if (v > editing.endFret) patch.endFret = v
                    onUpdateBlock(editing.id, patch)
                  }}
                  className="range-slider"
                />
              </div>

              <div className="editor-row">
                <label className="label">
                  끝 프렛: <strong style={{ color: 'var(--primary)' }}>{editing.endFret}</strong>
                </label>
                <input
                  type="range"
                  min={1}
                  max={numFrets}
                  value={editing.endFret}
                  onChange={e => {
                    const v = Number(e.target.value)
                    const patch: Partial<ScaleBlock> = { endFret: v }
                    if (v < editing.startFret) patch.startFret = v
                    onUpdateBlock(editing.id, patch)
                  }}
                  className="range-slider"
                />
              </div>

              <p className="editor-hint">
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>touch_app</span>
                프렛보드의 음을 탭하면 박스에서 제외/포함을 토글합니다.
                {editing.excludedNotes.length > 0 && (
                  <>
                    {' '}현재 <strong>{editing.excludedNotes.length}</strong>개 제외됨.
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => onUpdateBlock(editing.id, { excludedNotes: [] })}
                    >
                      모두 복원
                    </button>
                  </>
                )}
              </p>

              <div className="editor-actions">
                <button
                  type="button"
                  className="btn-danger-outline"
                  onClick={() => {
                    if (confirm(`"${editing.label}" 박스를 삭제할까요?`)) onDeleteBlock(editing.id)
                  }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 16 }}>delete</span>
                  삭제
                </button>
                <button type="button" className="btn-primary" onClick={onStopEdit}>
                  완료
                </button>
              </div>
            </div>
          )}

          <div className="block-io">
            <button type="button" className="btn-action btn-action-subtle" onClick={onExportJSON}>
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>download</span>
              JSON 내보내기
            </button>
            <button type="button" className="btn-action btn-action-subtle" onClick={handleImportClick}>
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>upload</span>
              JSON 가져오기
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
          </div>
        </>
      )}

      {mode === 'range' && (
        <div className="range-controls">
          <div className="range-row">
            <label className="label">
              시작 프렛: <strong style={{ color: 'var(--primary)' }}>{rangeStart}</strong>
            </label>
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
            <label className="label">
              끝 프렛: <strong style={{ color: 'var(--primary)' }}>{rangeEnd}</strong>
            </label>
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
          <p style={{ fontSize: 12, color: 'var(--on-surface-variant)', margin: '4px 0 0' }}>
            프렛 {rangeStart} ~ {rangeEnd} 범위만 강조 (밖은 흐리게)
          </p>
        </div>
      )}
    </div>
  )
}
