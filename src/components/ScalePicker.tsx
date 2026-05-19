import { CHROMATIC_SHARP, CHROMATIC_FLAT } from '../theory/notes'
import { SCALE_OPTIONS } from '../theory/scales'

interface ScalePickerProps {
  root: string
  scaleId: string
  preferFlats: boolean
  onRootChange: (root: string) => void
  onScaleIdChange: (id: string) => void
}

export function ScalePicker({ root, scaleId, preferFlats, onRootChange, onScaleIdChange }: ScalePickerProps) {
  const notes = preferFlats ? CHROMATIC_FLAT : CHROMATIC_SHARP
  return (
    <>
      <div className="card">
        <label className="label">Root Note</label>
        <select className="input" value={root} onChange={e => onRootChange(e.target.value)}>
          {notes.map(n => (<option key={n} value={n}>{n}</option>))}
        </select>
      </div>
      <div className="card">
        <label className="label">Scale Type</label>
        <select className="input" value={scaleId} onChange={e => onScaleIdChange(e.target.value)}>
          {SCALE_OPTIONS.map(s => (<option key={s.id} value={s.id}>{s.name}</option>))}
        </select>
      </div>
    </>
  )
}
