import { useEffect, useState } from 'react';
import { readJsonPref, writePref } from '../prefs.ts';

// The side panel's width, dragged by its left edge and kept in this browser.
// It is the CSS variable --panel-w on the page, which the panel and the room
// left for it (the action bar, the map tools) both read.

export const PANEL_WIDTH = { least: 280, start: 320, most: 720 } as const;

/** `width` kept between the least and the most, and never over half the screen. */
export function fitPanelWidth(width: number, screen: number): number {
  const most = Math.max(PANEL_WIDTH.least, Math.min(PANEL_WIDTH.most, Math.round(screen / 2)));
  return Math.round(Math.min(most, Math.max(PANEL_WIDTH.least, width)));
}

const stored = () => {
  const value = readJsonPref('sidebar-width');
  return typeof value === 'number' ? value : PANEL_WIDTH.start;
};

/** The panel's width and a handler that drags it from a press on its left edge. */
export function usePanelWidth(): { width: number; onPointerDown: (e: React.PointerEvent) => void } {
  const [width, setWidth] = useState(() => fitPanelWidth(stored(), globalThis.innerWidth));
  useEffect(() => {
    document.documentElement.style.setProperty('--panel-w', `${width}px`);
  }, [width]);
  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const start = { x: e.clientX, width };
    let last = width;
    const move = (m: PointerEvent) => {
      last = fitPanelWidth(start.width + start.x - m.clientX, globalThis.innerWidth);
      setWidth(last);
    };
    const up = () => {
      globalThis.removeEventListener('pointermove', move);
      globalThis.removeEventListener('pointerup', up);
      writePref('sidebar-width', String(last));
    };
    globalThis.addEventListener('pointermove', move);
    globalThis.addEventListener('pointerup', up);
  };
  return { width, onPointerDown };
}
