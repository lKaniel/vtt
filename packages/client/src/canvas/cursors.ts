/**
 * The map's cursors are the game's themed ones (`--cursor-*` in index.css,
 * pictures in public/art/cursors). Pixi writes the cursor of whatever is
 * under the pointer onto the canvas; this has it write the themed one.
 */
export const MAP_CURSORS = [
  'pointer',
  'crosshair',
  'attack',
  'grab',
  'grabbing',
  'move',
  'not-allowed',
  'text',
  'help',
] as const;

/** Points Pixi's cursor names at the themed cursors; `default` stays `inherit`, the page's own arrow. */
export function themeCursors(events: { cursorStyles: Record<string, unknown> }): void {
  for (const name of MAP_CURSORS) events.cursorStyles[name] = `var(--cursor-${name})`;
}
