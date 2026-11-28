import type { Fallen } from '@vtt/system-dnd5e';
import type { Graphics } from 'pixi.js';

// The mark over a creature at 0 hit points, drawn for everyone who sees it
// whatever its bar shows: the dead greyed out under a red skull, a dying
// character in a red ring under a red cross, a stable one under the cross.

const RED = 0xe03a3a;
const INK = 0x000000;

/** What a fallen creature wears: its picture darkened, a ring round it, and a cross or a skull over it. */
export function fallenLook(fallen: Fallen | undefined): { shade: boolean; ring: boolean; sign?: 'cross' | 'skull' } {
  if (fallen === 'dead') return { shade: true, ring: false, sign: 'skull' };
  if (fallen === 'dying') return { shade: false, ring: true, sign: 'cross' };
  if (fallen === 'stable') return { shade: false, ring: false, sign: 'cross' };
  return { shade: false, ring: false };
}

/** Draws the mark for `fallen` on a token of radius `r`. */
export function drawFallen(g: Graphics, fallen: Fallen | undefined, r: number): void {
  const look = fallenLook(fallen);
  if (look.shade) g.circle(0, 0, r).fill({ color: INK, alpha: 0.5 });
  if (look.ring) g.circle(0, 0, r * 1.05).stroke({ width: Math.max(4, r * 0.12), color: RED, alpha: 0.9 });
  if (look.sign === 'cross') drawCross(g, r * 0.55);
  if (look.sign === 'skull') drawSkull(g, r * 0.6);
}

function drawCross(g: Graphics, c: number): void {
  const lines = () => g.moveTo(-c, -c).lineTo(c, c).moveTo(c, -c).lineTo(-c, c);
  lines().stroke({ width: c * 0.42, color: INK, alpha: 0.85, cap: 'round' });
  lines().stroke({ width: c * 0.26, color: RED, cap: 'round' });
}

/** A plain skull: a round head and a jaw, dark eyes and nose, a black outline. */
function drawSkull(g: Graphics, s: number): void {
  const outline = { width: s * 0.1, color: INK };
  g.roundRect(-s * 0.45, s * 0.1, s * 0.9, s * 0.55, s * 0.12)
    .fill(RED)
    .stroke(outline);
  g.circle(0, -s * 0.1, s * 0.7)
    .fill(RED)
    .stroke(outline);
  g.roundRect(-s * 0.44, s * 0.12, s * 0.88, s * 0.2, s * 0.05).fill(RED);
  g.circle(-s * 0.28, -s * 0.05, s * 0.2).fill(INK);
  g.circle(s * 0.28, -s * 0.05, s * 0.2).fill(INK);
  g.poly([0, s * 0.12, -s * 0.09, s * 0.3, s * 0.09, s * 0.3]).fill(INK);
  for (const x of [-0.22, 0, 0.22]) g.rect(s * (x - 0.02), s * 0.48, s * 0.04, s * 0.17).fill(INK);
}
