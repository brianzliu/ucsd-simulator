/** A phone or tablet: its main pointer is a finger. Scripts that run parts of the game without a browser are not one. */
export const handheld = typeof window !== 'undefined' && typeof matchMedia === 'function'
  && navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches;
