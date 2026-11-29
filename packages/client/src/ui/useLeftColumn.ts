import { useCallback } from 'react';
import { leftColumnTop, type Edges } from '../play/hud-layout.ts';

/** How far right the left column (scene picker, party) reaches, with its gap. */
const COLUMN_RIGHT = 186;

/** The left column's parts, which stand outside the top strip. */
const COLUMN = ':scope > .party, :scope > [data-slot=scene-nav]';

/** The boxes of `elements` on the table, leaving out any not shown. */
function edgesOf(elements: Iterable<Element>, table: Element): Edges[] {
  const base = table.getBoundingClientRect();
  return [...elements].flatMap((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return [];
    return [
      { left: r.left - base.left, top: r.top - base.top, right: r.right - base.left, bottom: r.bottom - base.top },
    ];
  });
}

/**
 * A ref for the top strip: keeps `--left-top` on the table set to where the
 * left column may start, so the scene picker and the party never lie over the
 * top bar or the fight controls, whatever their size; and `--left-bottom` to
 * where the column ends, so the map tools rail below stays clear of it.
 */
export function useLeftColumn(): (strip: HTMLElement | null) => (() => void) | undefined {
  return useCallback((strip: HTMLElement | null) => {
    const table = strip?.parentElement;
    if (!strip || !table) return undefined;
    // Measured on the next frame: moving the column resizes what is watched,
    // and doing that inside the observer's callback is a ResizeObserver loop error.
    let frame = 0;
    const watch = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    const measure = () => {
      const top = leftColumnTop(edgesOf(strip.children, table), COLUMN_RIGHT);
      table.style.setProperty('--left-top', `${top}px`);
      const column = table.querySelectorAll(COLUMN);
      for (const part of column) watch.observe(part);
      table.style.setProperty(
        '--left-bottom',
        `${Math.max(top, leftColumnTop(edgesOf(column, table), COLUMN_RIGHT))}px`,
      );
    };
    watch.observe(strip);
    for (const child of strip.children) watch.observe(child);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, []);
}
