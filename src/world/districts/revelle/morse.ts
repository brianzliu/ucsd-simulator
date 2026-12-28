const CODE: Record<string, string> = {
  A: '.-', D: '-..', G: '--.', H: '....', O: '---', R: '.-.', T: '-', U: '..-', W: '.--',
};
/** The first message sent by telegraph, in 1844. */
export const MESSAGE = 'WHAT HATH GOD WROUGHT';
/** Seconds of one dot. The real pace is not published: this is about five words a minute, slow enough to read by eye. */
export const DOT_SECONDS = 0.24;

/** One entry per dot length, lit or dark: dot 1, dash 3, and dark for 1 inside a letter, 3 between letters and 7 between words. */
export const SIGNAL: readonly boolean[] = MESSAGE.split(' ').flatMap((word) => [
  ...[...word].flatMap((letter, i) => [
    ...(i ? [false, false, false] : []),
    ...[...CODE[letter]].flatMap((mark, k) => [...(k ? [false] : []), ...(mark === '.' ? [true] : [true, true, true])]),
  ]),
  false, false, false, false, false, false, false,
]);

export const isLit = (seconds: number): boolean => SIGNAL[Math.floor(seconds / DOT_SECONDS) % SIGNAL.length];
