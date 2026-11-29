// Where the column down the table's left side (the scene picker, then the
// party) starts: under whatever of the top strip reaches over that column.
// The top bar can grow to two lines and the fight controls wrap to the left
// edge on a narrow screen, so this is measured, never a fixed number.

export interface Edges {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The lowest bottom edge of the strip's parts that overlap the column (0 to `columnRight` px), or 8 when none do. */
export function leftColumnTop(parts: readonly Edges[], columnRight: number): number {
  return parts.filter((p) => p.left < columnRight).reduce((low, p) => Math.max(low, p.bottom), 8);
}
