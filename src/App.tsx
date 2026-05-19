import { useEffect, useMemo, useRef, useState } from 'react'
import { Fretboard } from './components/Fretboard'
import { ScalePicker } from './components/ScalePicker'
import { ChordSearch } from './components/ChordSearch'
import { DisplayOptions } from './components/DisplayOptions'
import { ScaleBlockSelector, type BlockMode } from './components/ScaleBlockSelector'
import { computeScaleBlocks, scalePositions, SCALES, type Position } from './theory/scales'
import { chordPositions, parseChord } from './theory/chords'
import { CHROMATIC_FLAT, CHROMATIC_SHARP, noteToSemitone, semitoneToNote } from './theory/notes'

type Mode = 'scale' | 'chord'
type NavKey = 'fretboard' | 'mode' | 'tuning' | 'options'

const STANDARD_TUNING = ['E', 'A', 'D', 'G', 'B', 'E']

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

  const [blockMode, setBlockMode] = useState<BlockMode>('all')
  const [selectedBlockId, setSelectedBlockId] = useState<number | null>(null)
  const [rangeStart, setRangeStart] = useState(1)
  const [rangeEnd, setRangeEnd] = useState(5)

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

  const blocks = useMemo(() => {
    if (mode !== 'scale') return []
    return computeScaleBlocks(scaleRoot, scaleId, tuning, numFrets)
  }, [mode, scaleRoot, scaleId, tuning, numFrets])

  useEffect(() => {
    setSelectedBlockId(null)
    if (blockMode === 'block' && blocks.length > 0) setSelectedBlockId(blocks[0].id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scaleRoot, scaleId])

  useEffect(() => {
    if (blockMode === 'block' && selectedBlockId === null && blocks.length > 0) {
      setSelectedBlockId(blocks[0].id)
    }
  }, [blockMode, blocks, selectedBlockId])

  const dimRange = useMemo<{ startFret: number; endFret: number } | null>(() => {
    if (mode !== 'scale') return null
    if (blockMode === 'all') return null
    if (blockMode === 'block') {
      const b = blocks.find(b => b.id === selectedBlockId)
      return b ? { startFret: b.startFret, endFret: b.endFret } : null
    }
    return { startFret: rangeStart, endFret: rangeEnd }
  }, [mode, blockMode, blocks, selectedBlockId, rangeStart, rangeEnd])

  // 헤더 요약
  const summary = useMemo(() => {
    if (mode === 'scale') {
      const sc = SCALES[scaleId]
      return sc ? `${scaleRoot} ${sc.name}` : ''
    }
    const parsed = parseChord(chordInput)
    return parsed ? `${parsed.root}${parsed.suffix} (${parsed.def.name})` : '— 입력 대기'
  }, [mode, scaleRoot, scaleId, chordInput])

  // Tip card: 스케일 모드면 구성음, 코드 모드면 코드톤
  const tip = useMemo(() => {
    if (mode === 'scale') {
      const sc = SCALES[scaleId]
      if (!sc) return null
      const rootSemi = noteToSemitone(scaleRoot)
      if (rootSemi < 0) return null
      const notes = sc.intervals.map(i => semitoneToNote((rootSemi + i) % 12, preferFlats))
      return {
        eyebrow: '이론 팁',
        text: `${scaleRoot} ${sc.name}: ${notes.join(', ')}`,
      }
    }
    const parsed = parseChord(chordInput)
    if (!parsed) return null
    const rootSemi = noteToSemitone(parsed.root)
    if (rootSemi < 0) return null
    const notes = parsed.def.intervals.map(i => semitoneToNote((rootSemi + i) % 12, preferFlats))
    return {
      eyebrow: '이론 팁',
      text: `${parsed.root}${parsed.suffix} (${parsed.def.name}): ${notes.join(', ')}`,
    }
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

  return (
    <>
      {/* Top App Bar */}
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
          {/* Summary chips */}
          <div className="summary-row">
            <span className="chip-summary">
              {mode === 'scale' ? '스케일' : '코드'} · <strong>{summary}</strong>
            </span>
            <span className="chip-summary chip-summary-muted">
              {notesCount}개 음 표시
            </span>
          </div>

          {/* Fretboard */}
          <section className="card card-fretboard" ref={fretboardRef}>
            <Fretboard
              tuning={tuning}
              numFrets={numFrets}
              positions={positions}
              labelMode={labelMode}
              highlightRoot={highlightRoot}
              showOpenNotes={showOpenNotes}
              dimRange={dimRange}
            />
          </section>

          {/* Mode toggle */}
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

          {/* Picker (bento) */}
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

          {/* Scale block 선택 (스케일 모드 전용) */}
          {mode === 'scale' && (
            <section className="card">
              <h2 className="card-title">스케일 박스</h2>
              <ScaleBlockSelector
                mode={blockMode}
                blocks={blocks}
                selectedBlockId={selectedBlockId}
                rangeStart={rangeStart}
                rangeEnd={rangeEnd}
                numFrets={numFrets}
                onModeChange={setBlockMode}
                onSelectBlock={setSelectedBlockId}
                onRangeStartChange={setRangeStart}
                onRangeEndChange={setRangeEnd}
              />
            </section>
          )}

          {/* Tuning */}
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

          {/* Display options */}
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

          {/* Tip card */}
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

      {/* Bottom navigation */}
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
