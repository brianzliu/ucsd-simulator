const CONTROLS: Record<string, readonly (readonly [action: string, ...keys: string[]])[]> = {
  'Getting around': [
    ['Move or steer', 'W', 'A', 'S', 'D', 'or arrows'],
    ['Sprint, push or boost', 'Shift'],
    ['Jump or ollie', 'Space'],
    ['Walk, skateboard, scooter, jetpack', '1', '2', '3', '4'],
    ['Next way of moving', 'Tab'],
    ['Jetpack up', 'Space'],
    ['Jetpack down', 'Q', 'Ctrl'],
  ],
  'Looking': [
    ['Look around', 'click or drag'],
    ['Zoom', 'scroll'],
    ['Change camera', 'C'],
    ['Campus map and fast travel', 'G'],
  ],
  'People and story': [
    ['Talk or examine', 'E'],
    ['Next line', 'Enter'],
    ['Pick a reply', '1', 'to 9'],
    ['Dap up someone nearby', 'R'],
    ['Hold up the Triton trident', 'U'],
    ['Try a door', 'F'],
    ['Raise your phone camera', 'V'],
    ['Skip a wait', 'N'],
    ['Journal', 'J'],
  ],
  'Settings': [
    ['Graphics: light, balanced or full', 'O'],
    ['An hour earlier or later', 'T', 'Y'],
    ['Mute', 'M'],
    ['Report a problem', 'B'],
    ['Controls', 'H'],
  ],
};

/** The same for a touch screen, where most things name themselves once they can be done. */
const TOUCH: Record<string, readonly (readonly [action: string, how: string])[]> = {
  'Getting around': [
    ['Move or steer', 'left thumb'],
    ['Look around', 'drag anywhere else'],
    ['Zoom', 'pinch'],
    ['Sprint, push or boost', 'tap once, again to stop'],
    ['Walk, skateboard, scooter, jetpack', 'the pictures at the bottom'],
    ['Jetpack', 'hold the up or down arrow'],
    ['Campus map and fast travel', 'tap the small map'],
  ],
  'People and story': [
    ['Talk, open doors, ride, take photos', 'tap the blue strip that comes up'],
    ['Next line', 'tap the conversation'],
  ],
};

/** Things that only have a key on a computer. `data-press` holds that key. */
const ACTIONS: readonly (readonly [key: string, label: string])[] = [
  ['KeyC', 'Change camera'], ['KeyO', 'Change graphics'], ['KeyM', 'Sound on or off'],
  ['KeyU', 'Hold up the trident'], ['KeyB', 'Report a problem'],
];

/** Lower-case entries are words between the keys, or things done with the mouse. */
const keyMarkup = (key: string) => (/^[a-z]/.test(key) ? `<span>${key}</span>` : `<kbd>${key}</kbd>`);

/** The list for keys and the one for touch. Styles show the one that fits (touch.css). `playing` adds buttons that act on the game. */
export function buildControlsMarkup(playing = false): string {
  const actions = playing ? `<section><h3>Settings</h3>
    <div class="button-row">${ACTIONS.map(([key, label]) => `<button type="button" class="button" data-press="${key}">${label}</button>`).join('')}</div>
    <div class="button-row"><button type="button" class="button" data-press="KeyT">Hour earlier</button><button type="button" class="button" data-press="KeyY">Hour later</button></div></section>` : '';
  return `<div class="game-controls touch-only">${Object.entries(TOUCH).map(([title, rows]) => `
    <section><h3>${title}</h3><dl>${rows.map(([action, how]) => `<div><dt>${action}</dt><dd>${how}</dd></div>`).join('')}</dl></section>`).join('')}${actions}</div>
  <div class="game-controls keys-only">${Object.entries(CONTROLS).map(([title, rows]) => `
    <section><h3>${title}</h3><dl>${rows.map(([action, ...keys]) =>
      `<div><dt>${action}</dt><dd>${keys.map(keyMarkup).join(' ')}</dd></div>`).join('')}</dl></section>`).join('')}</div>`;
}
