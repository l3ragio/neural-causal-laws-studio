const bitCounts = new Uint8Array(1 << 16)
for (let i = 1; i < bitCounts.length; i++) bitCounts[i] = bitCounts[i >>> 1] + (i & 1)

/** Enumerate the declared input domain, grouped by the exact number of changes. */
export function searchBooleanDomain(base: number, groups: readonly number[], byGroup: boolean, match: (value: number) => boolean) {
  const width = groups.reduce((sum, size) => sum + size, 0)
  const distances = Array.from({ length: (byGroup ? groups.length : width) + 1 },
    () => ({ evaluated: 0, matches: [] as number[] }))
  const offsets = groups.map((_, i) => groups.slice(i + 1).reduce((sum, size) => sum + size, 0))
  for (let mask = 1; mask < 2 ** width; mask++) {
    const distance = byGroup
      ? groups.reduce((sum, size, i) => sum + Number(((mask >>> offsets[i]) & (2 ** size - 1)) !== 0), 0)
      : bitCounts[mask]
    const bucket = distances[distance]
    bucket.evaluated++
    if (match(base ^ mask)) bucket.matches.push(base ^ mask)
  }
  return distances
}
