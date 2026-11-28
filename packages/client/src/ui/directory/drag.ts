import type { DocRef } from '@vtt/core';

// Moving things between folders by dragging: what is being moved, and from
// which list, so a folder of actors doesn't take a scene.

const MOVE_TYPE = 'application/x-vtt-folder-move';

export interface MovePayload {
  list: string;
  refs: DocRef[];
}

export function startMove(e: React.DragEvent, payload: MovePayload): void {
  e.dataTransfer.setData(MOVE_TYPE, JSON.stringify(payload));
  e.dataTransfer.effectAllowed = 'copyMove';
}

export const carriesMove = (e: React.DragEvent) => e.dataTransfer.types.includes(MOVE_TYPE);

/** What a drop carries for list `list`, or undefined for anything else. */
export function moveOf(e: React.DragEvent, list: string): DocRef[] | undefined {
  try {
    const payload = JSON.parse(e.dataTransfer.getData(MOVE_TYPE)) as MovePayload;
    return payload.list === list && Array.isArray(payload.refs) ? payload.refs : undefined;
  } catch {
    return undefined;
  }
}

/** How near the top or bottom of a scrolling list (px) a drag starts scrolling it, and how far each step goes. */
const EDGE = 48;
const STEP = 16;

/** How far a list should scroll while something is dragged at `y` over it: up near its top, down near its bottom, else 0. */
export function edgeScroll(box: { top: number; bottom: number }, y: number): number {
  if (y < box.top + EDGE) return -Math.ceil((STEP * (box.top + EDGE - y)) / EDGE);
  if (y > box.bottom - EDGE) return Math.ceil((STEP * (y - box.bottom + EDGE)) / EDGE);
  return 0;
}
