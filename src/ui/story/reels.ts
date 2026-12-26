const HUB = 38;
const FULL = 116;

/** The two reels of a cassette, with the tape wound across by `played` (0 at the start, 1 at the end). */
export function reelsMarkup(played: number): string {
  // The wound area moves from one reel to the other, as on a real tape.
  const radius = (share: number) => Math.sqrt(HUB ** 2 + (FULL ** 2 - HUB ** 2) * share).toFixed(1);
  const left = radius(1 - played);
  const right = radius(played);
  const hub = (x: number) => `<g class="reel" style="transform-origin: ${x}px 130px"><circle cx="${x}" cy="130" r="${HUB}" class="reel-hub" />
    ${[0, 60, 120, 180, 240, 300].map((turn) => `<rect x="${x - 4}" y="${130 - HUB + 6}" width="8" height="13" class="reel-tooth" transform="rotate(${turn} ${x} 130)" />`).join('')}</g>`;
  return `<svg class="story-reels" viewBox="0 0 640 262" aria-hidden="true">
    <path d="M${150 - Number(left)} 130 L18 252 H622 L${490 + Number(right)} 130" class="reel-tape" />
    <circle cx="150" cy="130" r="${left}" /><circle cx="490" cy="130" r="${right}" />${hub(150)}${hub(490)}</svg>`;
}
