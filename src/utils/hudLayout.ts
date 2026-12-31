export interface TelemetryInput {
  id: string;
  x: number;
  y: number;
  coreRadius: number;
  boxWidth: number;
  boxHeight: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TelemetryPlacement {
  id: string;
  targetX: number;
  targetY: number;
  elbowX: number;
  elbowY: number;
  labelX: number;
  labelY: number;
  align: 'left' | 'right';
}

function rectsOverlap(a: Rect, b: Rect, pad = 10): boolean {
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.y + a.h + pad <= b.y ||
    b.y + b.h + pad <= a.y
  );
}

function rectIntersectsCircle(r: Rect, cx: number, cy: number, radius: number): boolean {
  const nearestX = Math.max(r.x, Math.min(cx, r.x + r.w));
  const nearestY = Math.max(r.y, Math.min(cy, r.y + r.h));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < radius * radius;
}

function ccw(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): boolean {
  return (cy - ay) * (bx - ax) > (by - ay) * (cx - ax);
}

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): boolean {
  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: Rect
): boolean {
  const left = r.x;
  const right = r.x + r.w;
  const top = r.y;
  const bottom = r.y + r.h;
  return (
    segmentsIntersect(x1, y1, x2, y2, left, top, right, top) ||
    segmentsIntersect(x1, y1, x2, y2, right, top, right, bottom) ||
    segmentsIntersect(x1, y1, x2, y2, right, bottom, left, bottom) ||
    segmentsIntersect(x1, y1, x2, y2, left, bottom, left, top)
  );
}

/**
 * Solves non-crossing 45-degree SpaceX/NASA telemetry leader lines and label boxes
 * around projected 3D objects while avoiding object cores, HUD chrome, and viewport edges.
 */
export function computeTelemetryCallouts(
  items: TelemetryInput[],
  viewportW: number,
  viewportH: number,
  avoidRects: Rect[] = []
): TelemetryPlacement[] {
  if (items.length === 0) return [];

  const cx = items.reduce((sum, i) => sum + i.x, 0) / items.length;
  const cy = items.reduce((sum, i) => sum + i.y, 0) / items.length;

  const isCompact = viewportW < 700;
  const marginX = isCompact ? 14 : 30;
  const topSafe = isCompact ? 64 : 78;
  const bottomSafe = isCompact ? viewportH - 72 : viewportH - 86;

  const placedRects: Rect[] = [];
  const placedSegments: Array<[number, number, number, number]> = [];
  const results: TelemetryPlacement[] = [];

  // Place outer/edge items first or deterministically left-to-right
  const ordered = [...items].sort((a, b) => a.x - b.x || a.y - b.y);

  for (const item of ordered) {
    const outAngle = Math.atan2(item.y - cy, item.x - cx);
    const angleOffsets = [
      0,
      Math.PI / 5,
      -Math.PI / 5,
      (2 * Math.PI) / 5,
      (-2 * Math.PI) / 5,
      (3 * Math.PI) / 5,
      (-3 * Math.PI) / 5,
      Math.PI,
    ];
    const radii = isCompact
      ? [item.coreRadius + 24, item.coreRadius + 46]
      : [item.coreRadius + 34, item.coreRadius + 62, item.coreRadius + 92];

    let bestScore = Infinity;
    let bestPlacement: TelemetryPlacement | null = null;
    let bestRect: Rect | null = null;
    let bestSegs: Array<[number, number, number, number]> = [];

    for (const rDist of radii) {
      for (const delta of angleOffsets) {
        const theta = outAngle + delta;
        const elbowX = item.x + Math.cos(theta) * rDist;
        const elbowY = item.y + Math.sin(theta) * (rDist * 0.85);

        const align: 'left' | 'right' = Math.cos(theta) >= -0.08 ? 'left' : 'right';
        const tickLen = isCompact ? 14 : 20;
        const labelX = align === 'left' ? elbowX + tickLen : elbowX - tickLen;
        const labelY = elbowY;

        const rectX = align === 'left' ? labelX + 6 : labelX - item.boxWidth - 6;
        const rectY = labelY - item.boxHeight * 0.5;
        const rect: Rect = {
          x: rectX,
          y: rectY,
          w: item.boxWidth,
          h: item.boxHeight,
        };

        let score = rDist * 0.25 + Math.abs(delta) * 18;

        // Viewport clamping penalty
        if (rect.x < marginX) score += 2000 + (marginX - rect.x) * 20;
        if (rect.x + rect.w > viewportW - marginX) {
          score += 2000 + (rect.x + rect.w - (viewportW - marginX)) * 20;
        }
        if (rect.y < topSafe) score += 2000 + (topSafe - rect.y) * 20;
        if (rect.y + rect.h > bottomSafe) {
          score += 2000 + (rect.y + rect.h - bottomSafe) * 20;
        }

        // Avoid static HUD bars/docks
        for (const az of avoidRects) {
          if (rectsOverlap(rect, az, 8)) score += 3000;
        }

        // Never cover ANY galaxy/planet core
        for (const other of items) {
          if (rectIntersectsCircle(rect, other.x, other.y, other.coreRadius + 10)) {
            score += 4000;
          }
          if (
            other.id !== item.id &&
            segmentIntersectsRect(item.x, item.y, elbowX, elbowY, {
              x: other.x - other.coreRadius * 0.6,
              y: other.y - other.coreRadius * 0.6,
              w: other.coreRadius * 1.2,
              h: other.coreRadius * 1.2,
            })
          ) {
            score += 2500;
          }
        }

        // Never overlap already-placed labels or cross already-placed leader lines
        for (const pr of placedRects) {
          if (rectsOverlap(rect, pr, 10)) score += 5000;
          if (segmentIntersectsRect(item.x, item.y, elbowX, elbowY, pr)) score += 4500;
          if (segmentIntersectsRect(elbowX, elbowY, labelX, labelY, pr)) score += 4500;
        }

        const seg1: [number, number, number, number] = [item.x, item.y, elbowX, elbowY];
        const seg2: [number, number, number, number] = [elbowX, elbowY, labelX, labelY];
        for (const ps of placedSegments) {
          if (segmentsIntersect(...seg1, ...ps)) score += 4200;
          if (segmentsIntersect(...seg2, ...ps)) score += 4200;
        }

        if (score < bestScore) {
          bestScore = score;
          bestRect = rect;
          bestSegs = [seg1, seg2];
          bestPlacement = {
            id: item.id,
            targetX: item.x,
            targetY: item.y,
            elbowX,
            elbowY,
            labelX,
            labelY,
            align,
          };
        }
      }
    }

    if (bestPlacement && bestRect) {
      // Final safety clamp into visible viewport so compact/200% zoom never clips off-screen
      const clampedX = Math.max(
        marginX,
        Math.min(viewportW - marginX - item.boxWidth, bestRect.x)
      );
      const clampedY = Math.max(
        topSafe,
        Math.min(bottomSafe - item.boxHeight, bestRect.y)
      );
      bestRect.x = clampedX;
      bestRect.y = clampedY;
      bestPlacement.labelY = clampedY + item.boxHeight * 0.5;
      bestPlacement.elbowY = bestPlacement.labelY;
      bestPlacement.labelX =
        bestPlacement.align === 'left' ? clampedX - 6 : clampedX + item.boxWidth + 6;

      placedRects.push(bestRect);
      placedSegments.push(...bestSegs);
      results.push(bestPlacement);
    }
  }

  return results;
}
