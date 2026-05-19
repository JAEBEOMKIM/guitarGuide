import { useEffect, useMemo, useRef, useState } from 'react'
import { Fretboard } from './components/Fretboard'
import { ScalePicker } from './components/ScalePicker'
import { ChordSearch } from './components/ChordSearch'
import { DisplayOptions } from './components/DisplayOptions'
import { ScaleBlockSelector, type BlockMode } from './components/ScaleBlockSelector'
import {
  computeScaleBlocks,
  makeUserBlockId,
  noteKey,
  scalePositions,
  SCALES,
  type Position,
  type ScaleBlock,
} from './theory/scales'
import { chordPositions, parseChord } from './theory/chords'
import { CHROMATIC_FLAT, CHROMATIC_SHARP, noteToSemitone, semitoneToNote } from './theory/notes'

type Mode = 'scale' | 'chord'
type NavKey = 'fretboard' | 'mode' | 'tuning' | 'options'

const STANDARD_TUNING = ['E', 'A', 'D', 'G', 'B', 'E']

// 스케일+루트별 사용자 박스 키
const blockMapKey = (root: string, scaleId: string) => `${root}::${scaleId}`

export function App() {
  const [mode, setMode] = useState<Mode>('scale')
  const [scaleRoot, setScaleRoot] = useState('C')
  const [scaleId, setScaleId] = useState('major')
  const [chordInput, setChordInput] = useState('Cmaj7')
  const [tuning, setTuning] = useState<string[]>(STANDARD_TUNING)
  const [numFrets, setNumFrets] = useState(22)
  const [labelMode, setLabelMode] = useState<'degree' | 'note' | 'both'>('both')
  const [preferFlats, setPreferFlats] = useState(false)
  const [highlightRoot, setHighlightRoot] = useState(true)
  const [showOpenNotes, setShowOpenNotes] = useState(true)

  // 박스 선택 / 편집 상태
  const [blockMode, setBlockMode] = useState<BlockMode>('all')
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null)
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null)
  const [rangeStart, setRangeStart] = useState(1)
  const [rangeEnd, setRangeEnd] = useState(5)

  // 스케일+루트별 사용자 박스 저장소 — 비어있으면 auto 박스 사용
  const [customBlocksMap, setCustomBlocksMap] = useState<Record<string, ScaleBlock[]>>({})

  const [activeNav, setActiveNav] = useState<NavKey>('fretboard')

  const fretboardRef = useRef<HTMLElement | null>(null)
  const modeRef = useRef<HTMLElement | null>(null)
  const tuningRef = useRef<HTMLElement | null>(null)
  const optionsRef = useRef<HTMLElement | null>(null)

  const positions = useMemo<Position[]>(() => {
    if (mode === 'scale') {
      return scalePositions(scaleRoot, scaleId, tuning, numFrets, preferFlats)
    }
    const parsed = parseChord(chordInput)
    if (!parsed) return []
    return chordPositions(parsed.root, parsed.suffix, tuning, numFrets, preferFlats)
  }, [mode, scaleRoot, scaleId, chordInput, tuning, numFrets, preferFlats])

  const autoBlocks = useMemo<ScaleBlock[]>(() => {
    if (mode !== 'scale') return []
    return computeScaleBlocks(scaleRoot, scaleId, tuning, numFrets)
  }, [mode, scaleRoot, scaleId, tuning, numFrets])

  // 효과적인 박스 — 사용자 박스가 있으면 그것, 아니면 auto
  const currentMapKey = blockMapKey(scaleRoot, scaleId)
  const blocks = useMemo<ScaleBlock[]>(() => {
    const custom = customBlocksMap[currentMapKey]
    return custom ?? autoBlocks
  }, [customBlocksMap, currentMapKey, autoBlocks])

  // 박스 모드 변경 시 첫 박스 자동 선택
  useEffect(() => {
    if (blockMode === 'block' && (selectedBlockId === null || !blocks.find(b => b.id === selectedBlockId))) {
      setSelectedBlockId(blocks[0]?.id ?? null)
    }
    if (blockMode !== 'block') setEditingBlockId(null)
  }, [blockMode, blocks, selectedBlockId])

  // 스케일/루트 바뀌면 박스 선택 / 편집 초기화 (사용자 박스맵은 유지)
  useEffect(() => {
    setSelectedBlockId(null)
    setEditingBlockId(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scaleRoot, scaleId])

  // 박스 편집 헬퍼들 ─────────────────────────────────
  const ensureCustom = (): ScaleBlock[] => {
    const existing = customBlocksMap[currentMapKey]
    if (existing) return existing
    // auto blocks 를 deep copy 해서 custom map 으로 승격
    return autoBlocks.map(b => ({ ...b, excludedNotes: [...b.excludedNotes] }))
  }
  const writeBlocks = (next: ScaleBlock[]) => {
    setCustomBlocksMap(prev => ({ ...prev, [currentMapKey]: next }))
  }
  const updateBlock = (id: string, patch: Partial<ScaleBlock>) => {
    const next = ensureCustom().map(b => b.id === id ? { ...b, ...patch } : b)
    writeBlocks(next)
  }
  const addBlock = () => {
    const base = ensureCustom()
    const start = Math.max(1, Math.min(numFrets - 3, 1))
    const end = Math.min(numFrets, start + 3)
    const newBlock: ScaleBlock = {
      id: makeUserBlockId(),
      label: `Custom ${base.filter(b => b.origin === 'user').length + 1}`,
      startFret: start,
      endFret: end,
      excludedNotes: [],
      origin: 'user',
    }
    const next = [...base, newBlock]
    writeBlocks(next)
    setSelectedBlockId(newBlock.id)
    setEditingBlockId(newBlock.id)
  }
  const deleteBlock = (id: string) => {
    const next = ensureCustom().filter(b => b.id !== id)
    writeBlocks(next)
    if (selectedBlockId === id) setSelectedBlockId(next[0]?.id ?? null)
    if (editingBlockId === id) setEditingBlockId(null)
  }
  const resetBlocksToAuto = () => {
    setCustomBlocksMap(prev => {
      const { [currentMapKey]: _omit, ...rest } = prev
      return rest
    })
    setEditingBlockId(null)
  }
  const toggleNoteInEditingBlock = (stringIdx: number, fret: number) => {
    if (!editingBlockId) return
    const k = noteKey(stringIdx, fret)
    updateBlock(editingBlockId, (() => {
      const b = blocks.find(x => x.id === editingBlockId)
      if (!b) return {}
      const has = b.excludedNotes.includes(k)
      return { excludedNotes: has ? b.excludedNotes.filter(x => x !== k) : [...b.excludedNotes, k] }
    })())
  }

  // JSON 익스포트 / 임포트 ───────────────────────────
  const exportJSON = () => {
    const data = {
      version: 1,
      root: scaleRoot,
      scaleId,
      scaleName: SCALES[scaleId]?.name,
      tuning,
      blocks,
      exportedAt: new Date().toISOString(),
    }
    const json = JSON.stringify(data, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${scaleRoot}-${scaleId}-blocks.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }
  const importJSON = async (file: File) => {
    try {
      const text = await file.text()
      const data = JSON.parse(text)
      if (!Array.isArray(data.blocks)) {
        alert('JSON 형식 오류: blocks 배열이 없습니다.')
        return
      }
      // 박스 형식 검증
      const valid: ScaleBlock[] = []
      for (const b of data.blocks) {
        if (typeof b.startFret !== 'number' || typeof b.endFret !== 'number') continue
        valid.push({
          id: typeof b.id === 'string' ? b.id : makeUserBlockId(),
          label: typeof b.label === 'string' ? b.label : 'Imported',
          startFret: b.startFret,
          endFret: b.endFret,
          excludedNotes: Array.isArray(b.excludedNotes) ? b.excludedNotes.filter((x: unknown) => typeof x === 'string') : [],
          origin: b.origin === 'auto' ? 'auto' : 'user',
          anchorDegree: typeof b.anchorDegree === 'string' ? b.anchorDegree : undefined,
          anchorFret: typeof b.anchorFret === 'number' ? b.anchorFret : undefined,
        })
      }
      if (valid.length === 0) {
        alert('JSON 형식 오류: 유효한 박스가 없습니다.')
        return
      }
      // 임포트 시 스케일/루트도 같이 설정
      const targetRoot = typeof data.root === 'string' ? data.root : scaleRoot
      const targetScaleId = typeof data.scaleId === 'string' && SCALES[data.scaleId] ? data.scaleId : scaleId
      setScaleRoot(targetRoot)
      setScaleId(targetScaleId)
      const targetKey = blockMapKey(targetRoot, targetScaleId)
      setCustomBlocksMap(prev => ({ ...prev, [targetKey]: valid }))
      setBlockMode('block')
      setSelectedBlockId(valid[0].id)
      setEditingBlockId(null)
    } catch (e) {
      alert('JSON 파싱 실패: ' + (e instanceof Error ? e.message : String(e)))
    }
  }

  // 활성 박스 (블록 모드일 때) ────────────────────────
  const activeBlock = useMemo<ScaleBlock | null>(() => {
    if (mode !== 'scale' || blockMode !== 'block') return null
    return blocks.find(b => b.id === selectedBlockId) ?? null
  }, [mode, blockMode, blocks, selectedBlockId])

  // Fretboard 에 전달할 dim 정보
  const dimRange = useMemo<{ startFret: number; endFret: number; excludedNotes: string[] } | null>(() => {
    if (mode !== 'scale') return null
    if (blockMode === 'all') return null
    if (blockMode === 'block') {
      return activeBlock ? {
        startFret: activeBlock.startFret,
        endFret: activeBlock.endFret,
        excludedNotes: activeBlock.excludedNotes,
      } : null
    }
    return { startFret: rangeStart, endFret: rangeEnd, excludedNotes: [] }
  }, [mode, blockMode, activeBlock, rangeStart, rangeEnd])

  // 헤더 요약
  const summary = useMemo(() => {
    if (mode === 'scale') {
      const sc = SCALES[scaleId]
      return sc ? `${scaleRoot} ${sc.name}` : ''
    }
    const parsed = parseChord(chordInput)
    return parsed ? `${parsed.root}${parsed.suffix} (${parsed.def.name})` : '— 입력 대기'
  }, [mode, scaleRoot, scaleId, chordInput])

  const tip = useMemo(() => {
    if (mode === 'scale') {
      const sc = SCALES[scaleId]
      if (!sc) return null
      const rootSemi = noteToSemitone(scaleRoot)
      if (rootSemi < 0) return null
      const notes = sc.intervals.map(i => semitoneToNote((rootSemi + i) % 12, preferFlats))
      return { eyebrow: '이론 팁', text: `${scaleRoot} ${sc.name}: ${notes.join(', ')}` }
    }
    const parsed = parseChord(chordInput)
    if (!parsed) return null
    const rootSemi = noteToSemitone(parsed.root)
    if (rootSemi < 0) return null
    const notes = parsed.def.intervals.map(i => semitoneToNote((rootSemi + i) % 12, preferFlats))
    return { eyebrow: '이론 팁', text: `${parsed.root}${parsed.suffix} (${parsed.def.name}): ${notes.join(', ')}` }
  }, [mode, scaleRoot, scaleId, chordInput, preferFlats])

  const notesCount = positions.length

  const handleTuningChange = (idx: number, note: string) => {
    const next = [...tuning]
    next[idx] = note
    setTuning(next)
  }

  const resetTuning = () => setTuning(STANDARD_TUNING)

  const noteChoices = preferFlats ? CHROMATIC_FLAT : CHROMATIC_SHARP

  const scrollTo = (key: NavKey) => {
    setActiveNav(key)
    const map: Record<NavKey, React.RefObject<HTMLElement | null>> = {
      fretboard: fretboardRef,
      mode: modeRef,
      tuning: tuningRef,
      options: optionsRef,
    }
    const el = map[key].current
    if (!el) return
    const topbarH = 64
    const y = el.getBoundingClientRect().top + window.scrollY - topbarH - 8
    window.scrollTo({ top: y, behavior: 'smooth' })
  }

  // 사용자가 박스 맵을 수정했는지 (이 스케일+루트에 대해)
  const hasCustomBlocks = !!customBlocksMap[currentMapKey]

  return (
    <>
      <header className="app-topbar">
        <div className="topbar-brand">
          <span className="material-symbols-outlined filled" aria-hidden="true">music_note</span>
          <h1 className="topbar-title">Guitar Fretboard</h1>
        </div>
        <div className="topbar-actions">
          <button type="button" className="icon-btn" aria-label="설정" onClick={() => scrollTo('options')}>
            <span className="material-symbols-outlined">settings</span>
          </button>
        </div>
      </header>

      <div className="app-root">
        <main className="app-main">
          <div className="summary-row">
            <span className="chip-summary">
              {mode === 'scale' ? '스케일' : '코드'} · <strong>{summary}</strong>
            </span>
            <span className="chip-summary chip-summary-muted">
              {notesCount}개 음 표시
            </span>
            {editingBlockId && (
              <span className="chip-summary chip-summary-edit">
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>edit</span>
                편집 중
              </span>
            )}
          </div>

          <section className="card card-fretboard" ref={fretboardRef}>
            <Fretboard
              tuning={tuning}
              numFrets={numFrets}
              positions={positions}
              labelMode={labelMode}
              highlightRoot={highlightRoot}
              showOpenNotes={showOpenNotes}
              dimRange={dimRange}
              onToggleNote={editingBlockId ? toggleNoteInEditingBlock : undefined}
            />
          </section>

          <section ref={modeRef}>
            <div className="mode-toggle">
              <button
                type="button"
                className={mode === 'scale' ? 'btn-mode btn-mode-active' : 'btn-mode'}
                onClick={() => setMode('scale')}
              >
                Scales
              </button>
              <button
                type="button"
                className={mode === 'chord' ? 'btn-mode btn-mode-active' : 'btn-mode'}
                onClick={() => setMode('chord')}
              >
                Chords
              </button>
            </div>
          </section>

          {mode === 'scale' ? (
            <section className="bento-grid">
              <ScalePicker
                root={scaleRoot}
                scaleId={scaleId}
                preferFlats={preferFlats}
                onRootChange={setScaleRoot}
                onScaleIdChange={setScaleId}
              />
            </section>
          ) : (
            <section className="card">
              <h2 className="card-title">코드 입력</h2>
              <ChordSearch value={chordInput} onChange={setChordInput} />
            </section>
          )}

          {mode === 'scale' && (
            <section className="card">
              <div className="card-title-row">
                <h2 className="card-title">스케일 박스</h2>
                {hasCustomBlocks && (
                  <button type="button" className="btn-secondary" onClick={resetBlocksToAuto}>
                    자동 복구
                  </button>
                )}
              </div>
              <ScaleBlockSelector
                mode={blockMode}
                blocks={blocks}
                selectedBlockId={selectedBlockId}
                editingBlockId={editingBlockId}
                rangeStart={rangeStart}
                rangeEnd={rangeEnd}
                numFrets={numFrets}
                onModeChange={setBlockMode}
                onSelectBlock={setSelectedBlockId}
                onRangeStartChange={setRangeStart}
                onRangeEndChange={setRangeEnd}
                onStartEdit={(id) => { setSelectedBlockId(id); setEditingBlockId(id) }}
                onStopEdit={() => setEditingBlockId(null)}
                onUpdateBlock={updateBlock}
                onAddBlock={addBlock}
                onDeleteBlock={deleteBlock}
                onExportJSON={exportJSON}
                onImportJSON={importJSON}
              />
            </section>
          )}

          <section className="card" ref={tuningRef}>
            <div className="card-title-row">
              <h2 className="card-title">Tuning</h2>
              <button type="button" className="btn-secondary" onClick={resetTuning}>
                Reset to Standard
              </button>
            </div>
            <div className="tuning-grid">
              {tuning.map((note, idx) => {
                const stringNumber = tuning.length - idx
                return (
                  <div key={idx} className="tuning-cell">
                    <label className="label">
                      {stringNumber}번줄 ({STANDARD_TUNING[idx]})
                    </label>
                    <select
                      className="input"
                      value={note}
                      onChange={e => handleTuningChange(idx, e.target.value)}
                    >
                      {noteChoices.map(n => (<option key={n} value={n}>{n}</option>))}
                    </select>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="card" ref={optionsRef}>
            <h2 className="card-title">표시 옵션</h2>
            <DisplayOptions
              labelMode={labelMode}
              preferFlats={preferFlats}
              highlightRoot={highlightRoot}
              showOpenNotes={showOpenNotes}
              numFrets={numFrets}
              onLabelModeChange={setLabelMode}
              onPreferFlatsChange={setPreferFlats}
              onHighlightRootChange={setHighlightRoot}
              onShowOpenNotesChange={setShowOpenNotes}
              onNumFretsChange={setNumFrets}
            />
          </section>

          {tip && (
            <section className="tip-card" aria-live="polite">
              <div className="tip-icon">
                <span className="material-symbols-outlined filled">lightbulb</span>
              </div>
              <div className="tip-body">
                <h4 className="tip-eyebrow">{tip.eyebrow}</h4>
                <p className="tip-text">{tip.text}</p>
              </div>
            </section>
          )}
        </main>
      </div>

      <nav className="bottom-nav" aria-label="페이지 내비게이션">
        <button
          type="button"
          className={activeNav === 'fretboard' ? 'bottom-nav-item active' : 'bottom-nav-item'}
          onClick={() => scrollTo('fretboard')}
        >
          <span className="material-symbols-outlined">linear_scale</span>
          <span className="nav-label">Fretboard</span>
        </button>
        <button
          type="button"
          className={activeNav === 'mode' ? 'bottom-nav-item active' : 'bottom-nav-item'}
          onClick={() => { setMode('scale'); scrollTo('mode') }}
        >
          <span className="material-symbols-outlined">school</span>
          <span className="nav-label">Scales</span>
        </button>
        <button
          type="button"
          className={activeNav === 'tuning' ? 'bottom-nav-item active' : 'bottom-nav-item'}
          onClick={() => scrollTo('tuning')}
        >
          <span className="material-symbols-outlined">tune</span>
          <span className="nav-label">Tuning</span>
        </button>
        <button
          type="button"
          className={activeNav === 'options' ? 'bottom-nav-item active' : 'bottom-nav-item'}
          onClick={() => scrollTo('options')}
        >
          <span className="material-symbols-outlined">settings</span>
          <span className="nav-label">Options</span>
        </button>
      </nav>
    </>
  )
}
