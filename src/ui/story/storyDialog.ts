/** Markup helper for text that comes from story data. */
export const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (mark) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[mark]!);

/** A modal over the game. Its own keys stay inside it, so typing or Escape never reaches the player. */
export function createStoryDialog(className: string, labelledBy: string, onCancel: () => void): HTMLDialogElement {
  const dialog = document.createElement('dialog');
  dialog.className = `story-dialog ${className}`;
  dialog.setAttribute('aria-labelledby', labelledBy);
  for (const type of ['keydown', 'keyup'] as const) dialog.addEventListener(type, (event) => event.stopPropagation());
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    onCancel();
  });
  return dialog;
}
