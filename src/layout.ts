export interface Rect { x: number; y: number; w: number; h: number }

export interface Layout {
  width: number;
  height: number;
  /** Centre and half-size of the square that holds the item. */
  cx: number;
  cy: number;
  half: number;
  toolButtons: Rect[];
}

const GAP = 8;

/** Item in a central square; tools at the bottom (portrait) or on the right (landscape). */
export function computeLayout(width: number, height: number, toolCount: number, lefty = false): Layout {
  const landscape = width > height;
  const short = Math.min(width, height);
  const cross = landscape ? height : width;
  // A long row of tools folds in two on narrow screens.
  const rows = toolCount * (48 + GAP) + GAP > cross ? 2 : 1;
  const inRow = Math.ceil(toolCount / rows);
  const fit = (cross - GAP * (inRow + 1)) / Math.max(1, inRow);
  const size = Math.max(48, Math.min(rows > 1 ? 58 : 96, short * 0.22, fit));
  // Stages without buttons give the whole screen to the item.
  const depth = rows * size + (rows - 1) * GAP;
  const bar = toolCount ? depth + GAP * 3 : 0;
  const margin = Math.max(GAP * 1.5, short * 0.045);

  const areaW = landscape ? width - bar : width;
  const areaH = landscape ? height : height - bar;
  const half = Math.max(40, Math.min(areaW, areaH) / 2 - margin);
  // Stay centred on screen while there is room, otherwise slide away from the tool bar.
  const cx = Math.min(width / 2, areaW - margin - half);
  const cy = Math.min(height / 2, areaH - margin - half);

  // Keep tools near the item instead of the far screen edge on extreme aspect ratios.
  const reach = half + margin + GAP * 2;
  const barX = landscape ? Math.min(width - depth - GAP * 2, cx + reach) : 0;
  const barY = landscape ? 0 : Math.min(height - depth - GAP * 2, cy + reach);

  const span = inRow * size + (inRow - 1) * GAP * 2;
  const step = span <= cross - GAP * 2 ? size + GAP * 2 : size + GAP;
  const toolButtons = Array.from({ length: toolCount }, (_, i): Rect => {
    const row = Math.floor(i / inRow);
    const count = Math.min(inRow, toolCount - row * inRow);
    const along = cross / 2 - (step * (count - 1) + size) / 2 + (i % inRow) * step;
    const across = row * (size + GAP);
    return landscape ? { x: barX + across, y: along, w: size, h: size } : { x: along, y: barY + across, w: size, h: size };
  });
  // For the left hand the landscape screen is mirrored.
  if (landscape && lefty) return { width, height, cx: width - cx, cy, half, toolButtons: toolButtons.map((r) => ({ ...r, x: width - r.x - r.w })) };
  return { width, height, cx, cy, half, toolButtons };
}

export const contains = (r: Rect, x: number, y: number) =>
  x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
