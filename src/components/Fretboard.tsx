import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Position } from '../theory/scales'

interface FretboardProps {
  tuning: string[]
  numFrets: number
  positions: Position[]
  labelMode: 'degree' | 'note' | 'both'
  highlightRoot: boolean
  showOpenNotes: boolean
  /** 박스 필터 — 범위 밖 음은 흐리게, excludedNotes 도 흐리게 (제거하지 않음) */
  dimRange?: { startFret: number; endFret: number; excludedNotes?: string[] } | null
  /** 편집 모드 — 음 클릭 콜백 (있으면 음에 클릭 가능 hover state 적용) */
  onToggleNote?: (stringIdx: number, fret: number) => void
  fretboardColor?: string
  noteColor?: string
  rootColor?: string
}

// 레이아웃 상수 (zoom=1 기준 자연 크기)
const FRET_WIDTH = 56
const STRING_GAP = 22         // Stitch 디자인에 맞춰 줄 간격 확대 (16 → 22)
const PAD_TOP = 32
const PAD_BOTTOM = 36
const PAD_LEFT = 60
const PAD_RIGHT = 16
const NOTE_RADIUS = 14
const OPEN_RADIUS = 12
const INLAY_RADIUS = 4
const INLAY_SINGLE = new Set([3, 5, 7, 9, 15, 17, 19, 21])
const INLAY_DOUBLE = new Set([12, 24])

// 줄 굵기 — 저음 ↘ 고음
const STRING_WIDTHS = [3.0, 2.4, 1.9, 1.6, 1.3, 1.1]

// 줌 한계 — 1 = 100% (자연 크기), 1.6 = 160% 등
const MIN_ZOOM = 0.6
const MAX_ZOOM = 2.5

export function Fretboard({
  tuning,
  numFrets,
  positions,
  labelMode,
  highlightRoot,
  showOpenNotes,
  dimRange = null,
  onToggleNote,
  fretboardColor = 'var(--fretboard, #2c1e1a)',
  noteColor = 'var(--note, #0058be)',
  rootColor = 'var(--root, #ba1a1a)',
}: FretboardProps) {
  // SVG 자연 크기 (viewBox 기준)
  const naturalW = PAD_LEFT + (numFrets + 1) * FRET_WIDTH + PAD_RIGHT
  const naturalH = PAD_TOP + STRING_GAP * (tuning.length - 1) + PAD_BOTTOM

  // ── 줌 상태 ─────────────────────────────────────────
  const [zoom, setZoom] = useState(1)
  const scrollRef = useRef<HTMLDivElement>(null)

  // 줌 변경 시 포커스 보존 — 현재 scroll center 의 컨텐츠 좌표를 유지
  const lastZoomRef = useRef(1)
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const prevZoom = lastZoomRef.current
    if (zoom === prevZoom) return
    const ratio = zoom / prevZoom
    // 가시영역 중심의 컨텐츠 좌표를 동일하게 유지
    const centerX = el.scrollLeft + el.clientWidth / 2
    const newCenterX = centerX * ratio
    el.scrollLeft = newCenterX - el.clientWidth / 2
    lastZoomRef.current = zoom
  }, [zoom])

  // dimRange 변경 시 해당 영역으로 스크롤
  useEffect(() => {
    if (!dimRange) return
    const el = scrollRef.current
    if (!el) return
    const centerFret = (dimRange.startFret + dimRange.endFret) / 2
    const xNat = PAD_LEFT + (centerFret - 0.5) * FRET_WIDTH
    const xPx = xNat * zoom
    const target = Math.max(0, xPx - el.clientWidth / 2)
    el.scrollTo({ left: target, behavior: 'smooth' })
  }, [dimRange, zoom])

  const zoomBy = useCallback((factor: number) => {
    setZoom(prev => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev * factor)))
  }, [])

  const resetZoom = useCallback(() => {
    setZoom(1)
    const el = scrollRef.current
    if (el) el.scrollTo({ left: 0, behavior: 'smooth' })
  }, [])

  // ── 터치 pinch zoom ────────────────────────────────
  const pinchRef = useRef<{ active: boolean; startDist: number; startZoom: number }>({
    active: false, startDist: 0, startZoom: 1,
  })

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      pinchRef.current = {
        active: true,
        startDist: Math.hypot(dx, dy),
        startZoom: zoom,
      }
    }
  }, [zoom])

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    if (pinchRef.current.active && e.touches.length === 2) {
      e.preventDefault()
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      const dist = Math.hypot(dx, dy)
      if (pinchRef.current.startDist > 0) {
        const factor = dist / pinchRef.current.startDist
        const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pinchRef.current.startZoom * factor))
        setZoom(next)
      }
    }
  }, [])

  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    if (e.touches.length < 2) pinchRef.current.active = false
  }, [])

  // 휠 줌 (Ctrl/Cmd + wheel)
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      e.preventDefault()
      zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomBy])

  // ── 좌표 변환 ──────────────────────────────────────
  const fretToX = (fret: number): number => {
    if (fret === 0) return PAD_LEFT - FRET_WIDTH * 0.5
    return PAD_LEFT + (fret - 0.5) * FRET_WIDTH
  }
  const stringIdxToY = (stringIdx: number): number => {
    const fromTop = tuning.length - 1 - stringIdx
    return PAD_TOP + fromTop * STRING_GAP
  }

  // ── 그래픽 요소 ────────────────────────────────────
  const inlayElements = useMemo(() => {
    const els: React.ReactNode[] = []
    for (let f = 1; f <= numFrets; f++) {
      const x = PAD_LEFT + (f - 0.5) * FRET_WIDTH
      const midY = PAD_TOP + STRING_GAP * (tuning.length - 1) / 2
      if (INLAY_DOUBLE.has(f)) {
        els.push(
          <circle key={`d1-${f}`} cx={x} cy={midY - STRING_GAP * 1.2} r={INLAY_RADIUS} fill="rgba(255,255,255,0.28)" />,
          <circle key={`d2-${f}`} cx={x} cy={midY + STRING_GAP * 1.2} r={INLAY_RADIUS} fill="rgba(255,255,255,0.28)" />,
        )
      } else if (INLAY_SINGLE.has(f)) {
        els.push(
          <circle key={`s-${f}`} cx={x} cy={midY} r={INLAY_RADIUS} fill="rgba(255,255,255,0.28)" />,
        )
      }
    }
    return els
  }, [numFrets, tuning.length])

  const fretLines = useMemo(() => {
    const lines: React.ReactNode[] = []
    const yTop = PAD_TOP - STRING_GAP * 0.45
    const yBottom = PAD_TOP + STRING_GAP * (tuning.length - 1) + STRING_GAP * 0.45
    for (let f = 1; f <= numFrets; f++) {
      const x = PAD_LEFT + f * FRET_WIDTH
      lines.push(
        <line key={`fret-${f}`} x1={x} y1={yTop} x2={x} y2={yBottom}
              stroke="rgba(255,255,255,0.22)" strokeWidth={1.2} />,
      )
    }
    return lines
  }, [numFrets, tuning.length])

  const stringLines = useMemo(() => {
    const lines: React.ReactNode[] = []
    const xStart = PAD_LEFT - FRET_WIDTH
    const xEnd = PAD_LEFT + numFrets * FRET_WIDTH
    for (let s = 0; s < tuning.length; s++) {
      const y = stringIdxToY(s)
      const fromTop = tuning.length - 1 - s
      const w = STRING_WIDTHS[Math.min(fromTop, STRING_WIDTHS.length - 1)] ?? 1.5
      lines.push(
        <line key={`str-${s}`} x1={xStart} y1={y} x2={xEnd} y2={y}
              stroke="rgba(220, 220, 220, 0.9)" strokeWidth={w}
              strokeLinecap="round" />,
      )
    }
    return lines
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numFrets, tuning.length])

  const fretNumbers = useMemo(() => {
    const els: React.ReactNode[] = []
    const y = PAD_TOP + STRING_GAP * (tuning.length - 1) + STRING_GAP * 0.45 + 22
    const showAt = [1, 3, 5, 7, 9, 12, 15, 17, 19, 21, 24]
    for (const f of showAt) {
      if (f > numFrets) break
      const x = PAD_LEFT + (f - 0.5) * FRET_WIDTH
      els.push(
        <text key={`fn-${f}`} x={x} y={y} fontSize={11} fontWeight={600}
              fill="var(--on-surface-variant, #424754)" textAnchor="middle"
              fontFamily="ui-monospace, 'SF Mono', Menlo, monospace">
          {f}
        </text>,
      )
    }
    return els
  }, [numFrets, tuning.length])

  const stringLabels = useMemo(() => {
    const els: React.ReactNode[] = []
    for (let s = 0; s < tuning.length; s++) {
      els.push(
        <text key={`sl-${s}`} x={PAD_LEFT - FRET_WIDTH - 16} y={stringIdxToY(s) + 4}
              fontSize={12} fontWeight={700}
              fill="var(--on-surface-variant, #424754)" textAnchor="end"
              fontFamily="ui-monospace, 'SF Mono', Menlo, monospace">
          {tuning[s]}
        </text>,
      )
    }
    return els
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tuning.join(',')])

  // 박스 영역 하이라이트
  const blockOverlay = useMemo(() => {
    if (!dimRange) return null
    const xStart = PAD_LEFT + (dimRange.startFret - 1) * FRET_WIDTH
    const xEnd = PAD_LEFT + dimRange.endFret * FRET_WIDTH
    const yTop = PAD_TOP - STRING_GAP * 0.6
    const yBottom = PAD_TOP + STRING_GAP * (tuning.length - 1) + STRING_GAP * 0.6
    return (
      <rect
        x={xStart}
        y={yTop}
        width={xEnd - xStart}
        height={yBottom - yTop}
        fill="rgba(0, 88, 190, 0.15)"
        stroke="rgba(0, 88, 190, 0.7)"
        strokeWidth={1.8}
        strokeDasharray="6 3"
        rx={6}
        pointerEvents="none"
      />
    )
  }, [dimRange, tuning.length])

  // 음 위치
  const noteElements = useMemo(() => {
    const els: React.ReactNode[] = []
    const excludedSet = new Set(dimRange?.excludedNotes ?? [])
    for (const pos of positions) {
      if (pos.fret === 0 && !showOpenNotes) continue
      const x = fretToX(pos.fret)
      const y = stringIdxToY(pos.stringIdx)
      const isRoot = pos.isRoot && highlightRoot
      const r = pos.fret === 0 ? OPEN_RADIUS : NOTE_RADIUS
      const fill = isRoot ? rootColor : noteColor
      const stroke = pos.fret === 0 ? fill : 'none'
      const fillUsed = pos.fret === 0 ? 'var(--surface-container-lowest, #ffffff)' : fill

      const inFretRange = !dimRange ||
        (pos.fret >= dimRange.startFret && pos.fret <= dimRange.endFret) ||
        (pos.fret === 0 && showOpenNotes)
      const excluded = inFretRange && excludedSet.has(`${pos.stringIdx}-${pos.fret}`)
      const opacity = !inFretRange ? 0.2 : excluded ? 0.25 : 1

      const handleClick = onToggleNote
        ? (e: React.MouseEvent) => { e.stopPropagation(); onToggleNote(pos.stringIdx, pos.fret) }
        : undefined

      els.push(
        <g
          key={`n-${pos.stringIdx}-${pos.fret}`}
          opacity={opacity}
          onClick={handleClick}
          style={{ cursor: onToggleNote && inFretRange ? 'pointer' : 'default' }}
        >
          {/* invisible hit area for easier tapping on mobile */}
          {onToggleNote && (
            <circle cx={x} cy={y} r={r + 8} fill="transparent" pointerEvents="all" />
          )}
          <circle cx={x} cy={y} r={r}
                  fill={fillUsed}
                  stroke={stroke}
                  strokeWidth={pos.fret === 0 ? 2.5 : 0}
                  style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.25))' }} />
          {labelMode === 'both' ? (
            <>
              <text x={x} y={y - 1} fontSize={10} fontWeight={800}
                    fill={pos.fret === 0 ? fill : '#ffffff'}
                    textAnchor="middle" dominantBaseline="central"
                    fontFamily="ui-monospace, 'SF Mono', Menlo, monospace"
                    pointerEvents="none">
                {pos.degree}
              </text>
              <text x={x} y={y + 8.5} fontSize={8} fontWeight={600}
                    fill={pos.fret === 0 ? fill : 'rgba(255,255,255,0.9)'}
                    textAnchor="middle" dominantBaseline="central"
                    fontFamily="ui-monospace, 'SF Mono', Menlo, monospace"
                    pointerEvents="none">
                {pos.noteName}
              </text>
            </>
          ) : (
            <text x={x} y={y} fontSize={11} fontWeight={800}
                  fill={pos.fret === 0 ? fill : '#ffffff'}
                  textAnchor="middle" dominantBaseline="central"
                  fontFamily="ui-monospace, 'SF Mono', Menlo, monospace"
                  pointerEvents="none">
              {labelMode === 'note' ? pos.noteName : pos.degree}
            </text>
          )}
          {/* 제외된 음 — X 표시 */}
          {excluded && (
            <g pointerEvents="none">
              <line x1={x - r * 0.7} y1={y - r * 0.7} x2={x + r * 0.7} y2={y + r * 0.7}
                    stroke="var(--on-surface, #191c1e)" strokeWidth={2.2} strokeLinecap="round" />
              <line x1={x - r * 0.7} y1={y + r * 0.7} x2={x + r * 0.7} y2={y - r * 0.7}
                    stroke="var(--on-surface, #191c1e)" strokeWidth={2.2} strokeLinecap="round" />
            </g>
          )}
        </g>,
      )
    }
    return els
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [positions, labelMode, highlightRoot, showOpenNotes, noteColor, rootColor, dimRange, onToggleNote])

  const boardX = PAD_LEFT
  const boardY = PAD_TOP - STRING_GAP * 0.55
  const boardW = numFrets * FRET_WIDTH
  const boardH = STRING_GAP * (tuning.length - 1) + STRING_GAP * 1.1
  const openX = PAD_LEFT - FRET_WIDTH
  const openW = FRET_WIDTH

  // 픽셀 크기 (zoom 적용)
  const pxW = naturalW * zoom
  const pxH = naturalH * zoom

  return (
    <div className="fretboard-container">
      {/* 줌 컨트롤 */}
      <div className="fretboard-zoom-controls" role="toolbar" aria-label="줌 컨트롤">
        <button type="button" className="btn-zoom"
                onClick={() => zoomBy(1 / 1.25)}
                disabled={zoom <= MIN_ZOOM + 0.001}
                aria-label="축소">−</button>
        <div className="zoom-label" aria-live="polite">{Math.round(zoom * 100)}%</div>
        <button type="button" className="btn-zoom"
                onClick={() => zoomBy(1.25)}
                disabled={zoom >= MAX_ZOOM - 0.001}
                aria-label="확대">+</button>
        <button type="button" className="btn-zoom btn-zoom-reset"
                onClick={resetZoom}
                disabled={zoom === 1}
                aria-label="원래대로">⟲</button>
      </div>

      <div
        ref={scrollRef}
        className="fretboard-viewport"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <svg
          viewBox={`0 0 ${naturalW} ${naturalH}`}
          width={pxW}
          height={pxH}
          style={{ display: 'block', userSelect: 'none' }}
          preserveAspectRatio="xMidYMid meet"
          aria-label="Guitar fretboard"
        >
          {/* 개방현 영역 */}
          <rect x={openX} y={boardY} width={openW} height={boardH}
                fill="rgba(0,0,0,0.05)" rx={6} />

          {/* 프렛보드 배경 (로즈우드) */}
          <defs>
            <linearGradient id="rosewood-gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(0,0,0,0.1)" />
              <stop offset="50%" stopColor="rgba(0,0,0,0)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.15)" />
            </linearGradient>
          </defs>
          <rect x={boardX} y={boardY} width={boardW} height={boardH}
                fill={fretboardColor} rx={6}
                stroke="var(--fretboard-border, #3e2b26)" strokeWidth={1.5} />
          <rect x={boardX} y={boardY} width={boardW} height={boardH}
                fill="url(#rosewood-gradient)" rx={6} pointerEvents="none" />

          {/* 박스 영역 하이라이트 */}
          {blockOverlay}

          {/* 인레이 */}
          {inlayElements}

          {/* 프렛 라인 */}
          {fretLines}

          {/* 너트 */}
          <line
            x1={PAD_LEFT} y1={boardY}
            x2={PAD_LEFT} y2={boardY + boardH}
            stroke="#f5f5f5" strokeWidth={6} strokeLinecap="round"
          />

          {/* 줄 */}
          {stringLines}

          {/* 줄 이름 */}
          {stringLabels}

          {/* 프렛 번호 */}
          {fretNumbers}

          {/* 음 표시 */}
          {noteElements}
        </svg>
      </div>

      <p className="fretboard-hint">
        <span className="material-symbols-outlined" aria-hidden="true">
          {onToggleNote ? 'touch_app' : 'swap_horiz'}
        </span>
        {onToggleNote
          ? '음을 탭해서 박스에서 제외/포함'
          : '좌우로 스크롤 · 핀치로 확대'}
      </p>
    </div>
  )
}
