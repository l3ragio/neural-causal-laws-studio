/** Unsigned byte inputs and an unsigned byte threshold from the Paper 0 pair slice. */
export function booleanPair(x: number, y: number, threshold: number) {
  let carry = 0, atLeast = 1
  const stages = Array.from({ length: 8 }, (_, bit) => {
    const a = (x >>> bit) & 1, b = (y >>> bit) & 1, k = (threshold >>> bit) & 1
    const carryIn = carry, lowerAtLeast = atLeast
    const sum = b ^ k ^ carryIn
    carry = (b & k) | (carryIn & (b ^ k))
    atLeast = (a & (1 ^ sum)) | ((1 ^ (a ^ sum)) & lowerAtLeast)
    return { a, b, k, carryIn, lowerAtLeast, sum, carry, atLeast }
  })
  return { stages, target: atLeast & (1 ^ carry) }
}
