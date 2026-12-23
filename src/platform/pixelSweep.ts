export const prototypePixels = [235,295,379,437,488,573]

export type Prototype = { label: number, values: readonly number[] }

/** Squared Euclidean distances on the six displayed pixel positions, with first label on ties. */
export function scorePrototypes(input: readonly number[], examples: readonly Prototype[]) {
  const scores = examples.map(({label,values}) => ({
    label,
    distance: input.reduce((sum,value,i)=>sum+(value-values[i])**2,0),
  }))
  const first = scores.reduce((best,row)=> row.distance < best.distance ||
    (row.distance === best.distance && row.label < best.label) ? row : best)
  return { label: first.label, scores }
}

export function parseLevels(raw: string): number[] | null {
  const fields = raw.trim().split(/[\s,]+/)
  if (!raw.trim() || fields.some(field=>!/^\d{1,3}$/.test(field) || Number(field)>255)) return null
  const values = [...new Set(fields.map(Number))].sort((a,b)=>a-b)
  return values.length <= 6 ? values : null
}

export type SweepRow = { values: number[], distance: number, label: string }

/** Enumerate changed images only. Each enabled coordinate keeps its reference or takes an alternative value. */
export function enumeratePixelSweep(
  reference: readonly number[], enabled: readonly boolean[], levels: readonly number[],
  distance: number | 'all', classify: (input: readonly number[])=>string,
  overrides?: readonly (readonly number[] | undefined)[],
) {
  const selected = enabled.flatMap((on,i)=>on?[i]:[])
  const alternatives = selected.map(i=>(overrides?.[i] ?? levels).filter(value=>value!==reference[i]))
  const current = [...reference]
  const rows: SweepRow[] = []
  function visit(i:number, changed:number) {
    if (distance!=='all' && (changed>distance || changed+selected.length-i<distance)) return
    if (i===selected.length) {
      if (changed>0) rows.push({values:current.slice(),distance:changed,label:classify(current)})
      return
    }
    const position = selected[i]
    visit(i+1,changed)
    if (distance==='all' || changed<distance) {
      for (const value of alternatives[i]) {
        current[position]=value
        visit(i+1,changed+1)
      }
    }
    current[position]=reference[position]
  }
  visit(0,0)
  return rows
}
