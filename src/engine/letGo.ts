type Numbers = ArrayBufferView & { readonly buffer: ArrayBufferLike };

/**
 * Gives the memory of arrays back at once. Dropping them leaves it to the garbage collector, which let some 700 MB pile
 * up while the campus was built. The arrays, and anything else on the same buffers, are empty afterwards.
 * Older browsers just wait for the collector.
 */
export function letGo(...arrays: Numbers[]): void {
  for (const { buffer } of arrays) (buffer as { transfer?: (length: number) => ArrayBuffer }).transfer?.(0);
}
