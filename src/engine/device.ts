/** A phone or tablet: its main pointer is a finger. Scripts that run parts of the game without a browser are not one. */
export const handheld = typeof window !== 'undefined' && typeof matchMedia === 'function'
  && navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches;

/** What the graphics card can do. `main.ts` fills it in before anything is fetched. */
export const graphics = {
  /** Textures are held as ASTC blocks, in a quarter of the memory or less. Phones only: a computer has room for every pixel. */
  packed: false,
};
