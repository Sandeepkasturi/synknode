export interface Point {
  x: number; // Normalized [0, 1]
  y: number; // Normalized [0, 1]
}

/** Clockwise corners: [topLeft, topRight, bottomRight, bottomLeft] */
export type Quad = [Point, Point, Point, Point];

export type ScanFilter = "original" | "magic" | "crisp" | "bw";

export interface DetectionResult {
  quad: Quad;
  confidence: number;
  detected: boolean;
}

export interface VideoCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export const DEFAULT_GUIDE_QUAD: Quad = [
  { x: 0.14, y: 0.14 },
  { x: 0.86, y: 0.14 },
  { x: 0.86, y: 0.86 },
  { x: 0.14, y: 0.86 },
];

const clamp01 = (v: number) => Math.max(0.01, Math.min(0.99, v));

/**
 * Computes exact source crop rectangle matching CSS `object-cover` between
 * a raw video stream and its rendered container so corner overlays match visually 1:1.
 */
export function computeVisibleVideoCrop(
  videoWidth: number,
  videoHeight: number,
  viewWidth: number,
  viewHeight: number,
): VideoCropRect {
  if (videoWidth <= 0 || videoHeight <= 0 || viewWidth <= 0 || viewHeight <= 0) {
    return { sx: 0, sy: 0, sw: Math.max(1, videoWidth), sh: Math.max(1, videoHeight) };
  }
  const videoRatio = videoWidth / videoHeight;
  const viewRatio = viewWidth / viewHeight;
  if (Math.abs(videoRatio - viewRatio) < 0.005) {
    return { sx: 0, sy: 0, sw: videoWidth, sh: videoHeight };
  }
  if (videoRatio > viewRatio) {
    const sw = videoHeight * viewRatio;
    return { sx: (videoWidth - sw) * 0.5, sy: 0, sw, sh: videoHeight };
  }
  const sh = videoWidth / viewRatio;
  return { sx: 0, sy: (videoHeight - sh) * 0.5, sw: videoWidth, sh };
}

export function orderQuadPoints(points: Point[]): Quad {
  if (points.length !== 4) return DEFAULT_GUIDE_QUAD;
  const cx = points.reduce((s, p) => s + p.x, 0) / 4;
  const cy = points.reduce((s, p) => s + p.y, 0) / 4;

  const sorted = [...points].sort(
    (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx),
  );

  let tlIdx = 0;
  let minSum = Infinity;
  sorted.forEach((p, idx) => {
    const sum = p.x + p.y;
    if (sum < minSum) {
      minSum = sum;
      tlIdx = idx;
    }
  });

  const ordered: Point[] = [];
  for (let i = 0; i < 4; i++) {
    ordered.push(sorted[(tlIdx + i) % 4]);
  }
  return [ordered[0], ordered[1], ordered[2], ordered[3]];
}

function dist(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function quadArea(q: Quad): number {
  let area = 0;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    area += q[i].x * q[j].y - q[j].x * q[i].y;
  }
  return Math.abs(area) / 2;
}

function cornerAnglesValid(q: Quad): boolean {
  for (let i = 0; i < 4; i++) {
    const prev = q[(i + 3) % 4];
    const curr = q[i];
    const next = q[(i + 1) % 4];
    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    if (len1 < 0.08 || len2 < 0.08) return false;
    const cos = (v1x * v2x + v1y * v2y) / (len1 * len2);
    const deg = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
    if (deg < 42 || deg > 138) return false;
  }
  return true;
}

function isConvexQuad(q: Quad): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i];
    const b = q[(i + 1) % 4];
    const c = q[(i + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-6) return false;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (sign !== s) return false;
  }
  return true;
}

function convexHull(pts: Point[]): Point[] {
  if (pts.length <= 3) return pts;
  const sorted = [...pts].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
  const cross = (o: Point, a: Point, b: Point) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: Point[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Point[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

function reduceHullToQuad(hull: Point[]): Quad | null {
  if (hull.length < 4) return null;
  if (hull.length === 4) return orderQuadPoints(hull);

  const work = [...hull];
  while (work.length > 4) {
    let minAreaLoss = Infinity;
    let removeIdx = 0;
    const n = work.length;
    for (let i = 0; i < n; i++) {
      const a = work[(i + n - 1) % n];
      const b = work[i];
      const c = work[(i + 1) % n];
      const area = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) * 0.5;
      if (area < minAreaLoss) {
        minAreaLoss = area;
        removeIdx = i;
      }
    }
    work.splice(removeIdx, 1);
  }
  return orderQuadPoints(work);
}

function intersectLines(a1: Point, a2: Point, b1: Point, b2: Point): Point | null {
  const dax = a2.x - a1.x;
  const day = a2.y - a1.y;
  const dbx = b2.x - b1.x;
  const dby = b2.y - b1.y;
  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) < 1e-6) return null;
  const t = ((b1.x - a1.x) * dby - (b1.y - a1.y) * dbx) / denom;
  const x = a1.x + t * dax;
  const y = a1.y + t * day;
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < -0.12 || x > 1.12 || y < -0.12 || y > 1.12) {
    return null;
  }
  return { x: clamp01(x), y: clamp01(y) };
}

function fitWeightedLine(pts: Array<{ x: number; y: number; weight: number }>): [Point, Point] | null {
  if (pts.length < 3) return null;
  let wSum = 0;
  let mx = 0;
  let my = 0;
  for (const p of pts) {
    wSum += p.weight;
    mx += p.x * p.weight;
    my += p.y * p.weight;
  }
  if (wSum <= 0) return null;
  mx /= wSum;
  my /= wSum;

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of pts) {
    const dx = p.x - mx;
    const dy = p.y - my;
    sxx += p.weight * dx * dx;
    syy += p.weight * dy * dy;
    sxy += p.weight * dx * dy;
  }

  const theta = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const vx = Math.cos(theta);
  const vy = Math.sin(theta);
  return [
    { x: mx - vx, y: my - vy },
    { x: mx + vx, y: my + vy },
  ];
}

function fitLineLeastSquares(pts: Point[]): [Point, Point] | null {
  if (pts.length < 3) return null;
  return fitWeightedLine(pts.map((p) => ({ x: p.x, y: p.y, weight: 1 })));
}

function rdpDistanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function rdpOpen(pts: Point[], eps: number): Point[] {
  if (pts.length <= 2) return pts;
  let maxDist = 0;
  let maxIdx = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = rdpDistanceToSegment(pts[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > eps) {
    const left = rdpOpen(pts.slice(0, maxIdx + 1), eps);
    const right = rdpOpen(pts.slice(maxIdx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function approxClosedPolygonQuad(hull: Point[]): Quad | null {
  if (hull.length < 4) return null;
  if (hull.length === 4) return orderQuadPoints(hull);

  let minXIdx = 0;
  for (let i = 1; i < hull.length; i++) {
    if (hull[i].x < hull[minXIdx].x) minXIdx = i;
  }
  const rotated = [...hull.slice(minXIdx), ...hull.slice(0, minXIdx), hull[minXIdx]];
  for (const eps of [0.02, 0.03, 0.044, 0.06, 0.082]) {
    const simplified = rdpOpen(rotated, eps);
    simplified.pop();
    if (simplified.length === 4) {
      return orderQuadPoints(simplified);
    }
  }
  return reduceHullToQuad(hull);
}

interface OrientedEdgePoint {
  x: number;
  y: number;
  mag: number;
  thetaDeg: number; // [0, 180) gradient normal orientation
  boundaryJump: number; // Exterior-to-interior contrast across normal
}

interface HoughLine {
  thetaRad: number;
  rho: number;
  score: number;
  p1: Point;
  p2: Point;
}

const angleDiffDeg = (a: number, b: number) => {
  const d = Math.abs(a - b) % 180;
  return Math.min(d, 180 - d);
};

function refitHoughLine(line: HoughLine, edges: OrientedEdgePoint[]): HoughLine {
  const c = Math.cos(line.thetaRad);
  const s = Math.sin(line.thetaRad);
  const baseDeg = (line.thetaRad * 180) / Math.PI;
  const inliers: Array<{ x: number; y: number; weight: number }> = [];

  for (const e of edges) {
    if (angleDiffDeg(e.thetaDeg, baseDeg) > 12) continue;
    const rho = (e.x - 0.5) * c + (e.y - 0.5) * s;
    if (Math.abs(rho - line.rho) <= 0.024) {
      inliers.push({ x: e.x, y: e.y, weight: e.mag * (0.45 + 0.55 * e.boundaryJump) });
    }
  }

  const fitted = fitWeightedLine(inliers);
  if (!fitted) return line;
  return {
    ...line,
    p1: fitted[0],
    p2: fitted[1],
  };
}

function extractHoughQuads(edges: OrientedEdgePoint[]): Quad[] {
  if (edges.length < 24) return [];

  // Orientation histogram weighted by gradient + outer contrast jump so text lines lose out to outer borders
  const ANGLE_BINS = 60;
  const angleHist = new Float32Array(ANGLE_BINS);
  for (const e of edges) {
    const bin = Math.floor(e.thetaDeg / 3) % ANGLE_BINS;
    angleHist[bin] += e.mag * (0.35 + 0.65 * e.boundaryJump);
  }

  const smoothHist = new Float32Array(ANGLE_BINS);
  for (let b = 0; b < ANGLE_BINS; b++) {
    const prev = (b + ANGLE_BINS - 1) % ANGLE_BINS;
    const next = (b + 1) % ANGLE_BINS;
    smoothHist[b] = angleHist[prev] + 2 * angleHist[b] + angleHist[next];
  }

  // Pick top 2 distinct primary angle peaks (spaced at least 25 deg apart)
  const peakBins: number[] = [];
  const binOrder = Array.from({ length: ANGLE_BINS }, (_, i) => i).sort(
    (a, b) => smoothHist[b] - smoothHist[a],
  );
  for (const b of binOrder) {
    const ang = b * 3;
    if (!peakBins.some((pb) => angleDiffDeg(pb * 3, ang) < 24)) {
      peakBins.push(b);
      if (peakBins.length >= 2) break;
    }
  }

  const findPairsForAngleFamily = (centerAngleDeg: number): Array<[HoughLine, HoughLine]> => {
    const familyEdges = edges.filter((e) => angleDiffDeg(e.thetaDeg, centerAngleDeg) <= 15);
    if (familyEdges.length < 10) return [];

    const lines: HoughLine[] = [];
    const offsets = [-12, -9, -6, -3, 0, 3, 6, 9, 12];
    const RHO_STEP = 0.016;
    const RHO_MIN = -0.8;
    const RHO_BINS = 160;

    for (const off of offsets) {
      const angDeg = (centerAngleDeg + off + 180) % 180;
      const rad = (angDeg * Math.PI) / 180;
      const c = Math.cos(rad);
      const s = Math.sin(rad);
      const bins = new Float32Array(RHO_BINS);

      for (const e of familyEdges) {
        if (angleDiffDeg(e.thetaDeg, angDeg) > 10) continue;
        const rho = (e.x - 0.5) * c + (e.y - 0.5) * s;
        const rIdx = Math.round((rho - RHO_MIN) / RHO_STEP);
        if (rIdx >= 1 && rIdx < RHO_BINS - 1) {
          const wScore = e.mag * (0.35 + 0.65 * e.boundaryJump);
          bins[rIdx] += wScore;
          bins[rIdx - 1] += wScore * 0.45;
          bins[rIdx + 1] += wScore * 0.45;
        }
      }

      for (let r = 1; r < RHO_BINS - 1; r++) {
        const sc = bins[r];
        if (sc <= 0) continue;
        const rho = RHO_MIN + r * RHO_STEP;
        const bx = 0.5 + rho * c;
        const by = 0.5 + rho * s;
        const tx = -s;
        const ty = c;
        lines.push({
          thetaRad: rad,
          rho,
          score: sc,
          p1: { x: bx - tx, y: by - ty },
          p2: { x: bx + tx, y: by + ty },
        });
      }
    }

    if (lines.length < 2) return [];
    lines.sort((a, b) => b.score - a.score);

    const topPeaks: HoughLine[] = [];
    for (const l of lines) {
      const tooClose = topPeaks.some(
        (existing) =>
          Math.abs(existing.rho - l.rho) < 0.13 &&
          angleDiffDeg((existing.thetaRad * 180) / Math.PI, (l.thetaRad * 180) / Math.PI) < 12,
      );
      if (!tooClose) {
        topPeaks.push(l);
        if (topPeaks.length >= 7) break;
      }
    }

    const pairs: Array<{ pair: [HoughLine, HoughLine]; score: number }> = [];
    for (let i = 0; i < topPeaks.length; i++) {
      for (let j = i + 1; j < topPeaks.length; j++) {
        const a = topPeaks[i];
        const b = topPeaks[j];
        if (angleDiffDeg((a.thetaRad * 180) / Math.PI, (b.thetaRad * 180) / Math.PI) > 18) continue;
        const sep = Math.abs(a.rho - b.rho);
        if (sep < 0.16) continue;
        // Prefer opposite-side pairs spanning around the center
        const flanksCenter = a.rho * b.rho <= 0.04;
        const mult = (flanksCenter ? 1.2 : 0.95) * (sep > 0.28 ? 1.15 : 0.95);
        pairs.push({
          pair: [refitHoughLine(a, edges), refitHoughLine(b, edges)],
          score: (a.score + b.score) * mult,
        });
      }
    }
    pairs.sort((x, y) => y.score - x.score);
    return pairs.slice(0, 2).map((p) => p.pair);
  };

  const results: Quad[] = [];
  for (const binA of peakBins) {
    let bestBinB = (binA + 30) % ANGLE_BINS;
    let bestBScore = -1;
    for (let offset = 18; offset <= 42; offset++) {
      const b = (binA + offset) % ANGLE_BINS;
      if (smoothHist[b] > bestBScore) {
        bestBScore = smoothHist[b];
        bestBinB = b;
      }
    }

    const pairsA = findPairsForAngleFamily(binA * 3 + 1.5);
    const pairsB = findPairsForAngleFamily(bestBinB * 3 + 1.5);
    for (const pa of pairsA) {
      for (const pb of pairsB) {
        const corners: Point[] = [];
        let valid = true;
        for (const la of pa) {
          for (const lb of pb) {
            const pt = intersectLines(la.p1, la.p2, lb.p1, lb.p2);
            if (!pt) {
              valid = false;
              break;
            }
            corners.push(pt);
          }
          if (!valid) break;
        }
        if (valid && corners.length === 4) {
          results.push(orderQuadPoints(corners));
        }
      }
    }
  }
  return results;
}

function scoreQuad(
  q: Quad,
  grad: Float32Array,
  gxArr: Float32Array,
  gyArr: Float32Array,
  contrast: Float32Array,
  w: number,
  h: number,
): number {
  const area = quadArea(q);
  if (area < 0.08 || area > 0.94) return 0;
  if (!isConvexQuad(q) || !cornerAnglesValid(q)) return 0;

  let alignedGradSum = 0;
  let contrastJump = 0;
  let strongEdgeRatio = 0;
  let sampleCount = 0;

  for (let side = 0; side < 4; side++) {
    const a = q[side];
    const b = q[(side + 1) % 4];
    const steps = 18;
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const eLen = Math.hypot(ex, ey) || 1;
    const nxUnit = -ey / eLen;
    const nyUnit = ex / eLen;
    const ux = nxUnit * 3.5;
    const uy = nyUnit * 3.5;

    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const px = Math.round((a.x + ex * t) * (w - 1));
      const py = Math.round((a.y + ey * t) * (h - 1));
      if (px < 1 || px >= w - 1 || py < 1 || py >= h - 1) continue;

      let bestAligned = 0;
      for (let oy = -2; oy <= 2; oy++) {
        for (let ox = -2; ox <= 2; ox++) {
          const sx = Math.max(0, Math.min(w - 1, px + ox));
          const sy = Math.max(0, Math.min(h - 1, py + oy));
          const si = sy * w + sx;
          const g = grad[si];
          if (g > 8) {
            const align = Math.abs(gxArr[si] * nxUnit + gyArr[si] * nyUnit) / g;
            bestAligned = Math.max(bestAligned, g * (0.35 + 0.65 * align));
          }
        }
      }
      if (bestAligned >= 22) strongEdgeRatio++;
      alignedGradSum += Math.min(1, bestAligned / 155);

      const ix = Math.max(0, Math.min(w - 1, Math.round(px - ux)));
      const iy = Math.max(0, Math.min(h - 1, Math.round(py - uy)));
      const ox = Math.max(0, Math.min(w - 1, Math.round(px + ux)));
      const oy = Math.max(0, Math.min(h - 1, Math.round(py + uy)));
      contrastJump += Math.min(1, Math.abs(contrast[iy * w + ix] - contrast[oy * w + ox]) / 68);
      sampleCount++;
    }
  }

  if (sampleCount === 0) return 0;
  const edgeScore = alignedGradSum / sampleCount;
  const boundaryScore = contrastJump / sampleCount;
  const consistency = strongEdgeRatio / sampleCount;
  const areaBonus = area > 0.14 && area < 0.86 ? 0.12 : 0.04;
  return edgeScore * 0.4 + boundaryScore * 0.35 + consistency * 0.25 + areaBonus;
}

/** Local micro-refinement: nudges each corner slightly inward/outward toward strongest edge gradient. */
function refineQuadCorners(
  q: Quad,
  grad: Float32Array,
  contrast: Float32Array,
  gxArr: Float32Array,
  gyArr: Float32Array,
  w: number,
  h: number,
): Quad {
  let current: Quad = [{ ...q[0] }, { ...q[1] }, { ...q[2] }, { ...q[3] }];
  let bestScore = scoreQuad(current, grad, gxArr, gyArr, contrast, w, h);

  const offsets = [-0.012, -0.006, 0.006, 0.012];
  for (let cIdx = 0; cIdx < 4; cIdx++) {
    for (const dx of offsets) {
      for (const dy of offsets) {
        const trial: Quad = [
          { ...current[0] },
          { ...current[1] },
          { ...current[2] },
          { ...current[3] },
        ];
        trial[cIdx] = {
          x: clamp01(current[cIdx].x + dx),
          y: clamp01(current[cIdx].y + dy),
        };
        const sc = scoreQuad(trial, grad, gxArr, gyArr, contrast, w, h);
        if (sc > bestScore + 0.004) {
          bestScore = sc;
          current = trial;
        }
      }
    }
  }
  return current;
}

function medianChannel(values: number[]): number {
  if (values.length === 0) return 0;
  const copy = [...values].sort((a, b) => a - b);
  return copy[Math.floor(copy.length / 2)];
}

/**
 * Multi-strategy document/card corner & border detector:
 * - Trimmed median perimeter background reference (immune to laptops/plants at edge)
 * - Multi-channel chromatic + luminance Sobel + Non-Maximum Suppression edge thinning
 * - Morphological gap closing on central foreground region + Convex Hull + RDP
 * - Multi-pair Orientation- & Contrast-Jump-Weighted Hough line intersection + LS refit + corner snap
 * - Directional gradient ray-fit fallback
 */
export function detectDocumentQuad(imageData: ImageData): DetectionResult {
  const { width: w, height: h, data } = imageData;
  if (w < 32 || h < 32) {
    return { quad: DEFAULT_GUIDE_QUAD, confidence: 0, detected: false };
  }

  const total = w * h;
  const rArr = new Float32Array(total);
  const gArr = new Float32Array(total);
  const bArr = new Float32Array(total);
  const lum = new Float32Array(total);
  const smoothed = new Float32Array(total);
  const gxArr = new Float32Array(total);
  const gyArr = new Float32Array(total);
  const grad = new Float32Array(total);
  const contrast = new Float32Array(total);

  // Sample outer frame border ring using median per channel so partial edge clutter won't skew desk color
  const borderR: number[] = [];
  const borderG: number[] = [];
  const borderB: number[] = [];
  const marginX = Math.max(2, Math.floor(w * 0.05));
  const marginY = Math.max(2, Math.floor(h * 0.05));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      rArr[idx] = r;
      gArr[idx] = g;
      bArr[idx] = b;
      lum[idx] = 0.299 * r + 0.587 * g + 0.114 * b;
      if ((x < marginX || x >= w - marginX || y < marginY || y >= h - marginY) && idx % 2 === 0) {
        borderR.push(r);
        borderG.push(g);
        borderB.push(b);
      }
    }
  }

  const bgR = medianChannel(borderR);
  const bgG = medianChannel(borderG);
  const bgB = medianChannel(borderB);

  for (let idx = 0; idx < total; idx++) {
    contrast[idx] =
      (Math.abs(rArr[idx] - bgR) + Math.abs(gArr[idx] - bgG) + Math.abs(bArr[idx] - bgB)) / 3;
  }

  // Gaussian 3x3 smoothing to suppress table grain while keeping page edges sharp
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      smoothed[i] =
        (lum[i - w - 1] + 2 * lum[i - w] + lum[i - w + 1] +
          2 * lum[i - 1] + 4 * lum[i] + 2 * lum[i + 1] +
          lum[i + w - 1] + 2 * lum[i + w] + lum[i + w + 1]) / 16;
    }
  }

  // Multi-channel chromatic + luminance Sobel gradient
  let maxGrad = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gxL =
        -smoothed[i - w - 1] + smoothed[i - w + 1] +
        -2 * smoothed[i - 1] + 2 * smoothed[i + 1] +
        -smoothed[i + w - 1] + smoothed[i + w + 1];
      const gyL =
        -smoothed[i - w - 1] - 2 * smoothed[i - w] - smoothed[i - w + 1] +
        smoothed[i + w - 1] + 2 * smoothed[i + w] + smoothed[i + w + 1];

      const gxR = -rArr[i - w - 1] + rArr[i - w + 1] - 2 * rArr[i - 1] + 2 * rArr[i + 1] - rArr[i + w - 1] + rArr[i + w + 1];
      const gyR = -rArr[i - w - 1] - 2 * rArr[i - w] - rArr[i - w + 1] + rArr[i + w - 1] + 2 * rArr[i + w] + rArr[i + w + 1];
      const gxB = -bArr[i - w - 1] + bArr[i - w + 1] - 2 * bArr[i - 1] + 2 * bArr[i + 1] - bArr[i + w - 1] + bArr[i + w + 1];
      const gyB = -bArr[i - w - 1] - 2 * bArr[i - w] - bArr[i - w + 1] + bArr[i + w - 1] + 2 * bArr[i + w] + bArr[i + w + 1];

      const magL = Math.hypot(gxL, gyL);
      const magC = Math.max(Math.hypot(gxR, gyR), Math.hypot(gxB, gyB));
      const g = Math.max(magL, magC * 0.72);

      gxArr[i] = magL >= magC * 0.72 ? gxL : gxR;
      gyArr[i] = magL >= magC * 0.72 ? gyL : gyR;
      grad[i] = g;
      if (g > maxGrad) maxGrad = g;
    }
  }

  // Non-Maximum Suppression + Exterior-Contrast Jump tagging
  const edgePts: OrientedEdgePoint[] = [];
  const nmsThresh = Math.max(20, maxGrad * 0.16);
  for (let y = 3; y < h - 3; y++) {
    for (let x = 3; x < w - 3; x++) {
      const i = y * w + x;
      const g = grad[i];
      if (g < nmsThresh) continue;
      let angle = (Math.atan2(gyArr[i], gxArr[i]) * 180) / Math.PI;
      if (angle < 0) angle += 180;

      let g1 = 0;
      let g2 = 0;
      if (angle < 22.5 || angle >= 157.5) {
        g1 = grad[i - 1];
        g2 = grad[i + 1];
      } else if (angle < 67.5) {
        g1 = grad[i - w - 1];
        g2 = grad[i + w + 1];
      } else if (angle < 112.5) {
        g1 = grad[i - w];
        g2 = grad[i + w];
      } else {
        g1 = grad[i - w + 1];
        g2 = grad[i + w - 1];
      }

      if (g >= g1 && g >= g2) {
        const nx = (gxArr[i] / (Math.hypot(gxArr[i], gyArr[i]) || 1)) * 3;
        const ny = (gyArr[i] / (Math.hypot(gxArr[i], gyArr[i]) || 1)) * 3;
        const px1 = Math.max(0, Math.min(w - 1, Math.round(x + nx)));
        const py1 = Math.max(0, Math.min(h - 1, Math.round(y + ny)));
        const px2 = Math.max(0, Math.min(w - 1, Math.round(x - nx)));
        const py2 = Math.max(0, Math.min(h - 1, Math.round(y - ny)));
        const jump = Math.min(1, Math.abs(contrast[py1 * w + px1] - contrast[py2 * w + px2]) / 68);

        edgePts.push({
          x: x / (w - 1),
          y: y / (h - 1),
          mag: g,
          thetaDeg: angle >= 180 ? angle - 180 : angle,
          boundaryJump: jump,
        });
      }
    }
  }

  const candidates: Quad[] = [];

  // Strategy B: Multi-pair Contrast-Weighted Hough Lines + Sub-pixel Refit
  candidates.push(...extractHoughQuads(edgePts));

  // Strategy A: Morphologically Closed Central Foreground Blob -> Convex Hull -> RDP
  let meanContrast = 0;
  for (let i = 0; i < total; i++) meanContrast += contrast[i];
  meanContrast /= total;
  const fgThresh = Math.max(15, Math.min(72, meanContrast * 1.05));

  const rawMask = new Uint8Array(total);
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const idx = y * w + x;
      if (contrast[idx] >= fgThresh) rawMask[idx] = 1;
    }
  }

  // Light 3x3 morphological closing (dilate into gap if >= 5 foreground neighbors) to bridge subtle shadow glares
  const fgMask = new Uint8Array(total);
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const idx = y * w + x;
      if (rawMask[idx]) {
        fgMask[idx] = 1;
      } else {
        const nbCount =
          rawMask[idx - 1] +
          rawMask[idx + 1] +
          rawMask[idx - w] +
          rawMask[idx + w] +
          rawMask[idx - w - 1] +
          rawMask[idx - w + 1] +
          rawMask[idx + w - 1] +
          rawMask[idx + w + 1];
        if (nbCount >= 5) fgMask[idx] = 1;
      }
    }
  }

  const visited = new Uint8Array(total);
  let bestComponent: number[] = [];
  let bestCompWeight = 0;
  const queue = new Int32Array(total);

  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const start = y * w + x;
      if (!fgMask[start] || visited[start]) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      visited[start] = 1;
      const comp: number[] = [];
      let sumX = 0;
      let sumY = 0;

      while (head < tail) {
        const cur = queue[head++];
        comp.push(cur);
        const cx = cur % w;
        const cy = (cur - cx) / w;
        sumX += cx;
        sumY += cy;

        const neighbors = [
          cx > 1 ? cur - 1 : -1,
          cx < w - 2 ? cur + 1 : -1,
          cy > 1 ? cur - w : -1,
          cy < h - 2 ? cur + w : -1,
        ];
        for (const nb of neighbors) {
          if (nb >= 0 && fgMask[nb] && !visited[nb]) {
            visited[nb] = 1;
            queue[tail++] = nb;
          }
        }
      }

      if (comp.length > total * 0.06 && comp.length < total * 0.94) {
        const meanX = sumX / comp.length / (w - 1);
        const meanY = sumY / comp.length / (h - 1);
        const centerDist = Math.hypot(meanX - 0.5, meanY - 0.5);
        const centrality = Math.max(0.45, 1.25 - centerDist);
        const weight = comp.length * centrality;
        if (weight > bestCompWeight) {
          bestCompWeight = weight;
          bestComponent = comp;
        }
      }
    }
  }

  if (bestComponent.length > 0) {
    const boundaryPts: Point[] = [];
    for (const idx of bestComponent) {
      const cx = idx % w;
      const cy = (idx - cx) / w;
      if (!fgMask[idx - 1] || !fgMask[idx + 1] || !fgMask[idx - w] || !fgMask[idx + w]) {
        boundaryPts.push({ x: cx / (w - 1), y: cy / (h - 1) });
      }
    }
    if (boundaryPts.length >= 8) {
      const hull = convexHull(boundaryPts);
      const q = approxClosedPolygonQuad(hull);
      if (q) candidates.push(q);
    }
  }

  // Strategy C: Directional gradient ray-hits fallback
  const edgeThresh = Math.max(22, maxGrad * 0.22);
  const topHits: Point[] = [];
  const bottomHits: Point[] = [];
  const leftHits: Point[] = [];
  const rightHits: Point[] = [];

  const cols = 14;
  for (let i = 2; i < cols - 2; i++) {
    const x = Math.round((i / (cols - 1)) * (w - 1));
    for (let y = 3; y < Math.floor(h * 0.48); y++) {
      if (grad[y * w + x] >= edgeThresh) {
        topHits.push({ x: x / (w - 1), y: y / (h - 1) });
        break;
      }
    }
    for (let y = h - 4; y > Math.floor(h * 0.52); y--) {
      if (grad[y * w + x] >= edgeThresh) {
        bottomHits.push({ x: x / (w - 1), y: y / (h - 1) });
        break;
      }
    }
  }

  const rows = 14;
  for (let i = 2; i < rows - 2; i++) {
    const y = Math.round((i / (rows - 1)) * (h - 1));
    for (let x = 3; x < Math.floor(w * 0.48); x++) {
      if (grad[y * w + x] >= edgeThresh) {
        leftHits.push({ x: x / (w - 1), y: y / (h - 1) });
        break;
      }
    }
    for (let x = w - 4; x > Math.floor(w * 0.52); x--) {
      if (grad[y * w + x] >= edgeThresh) {
        rightHits.push({ x: x / (w - 1), y: y / (h - 1) });
        break;
      }
    }
  }

  const topLine = fitLineLeastSquares(topHits);
  const rightLine = fitLineLeastSquares(rightHits);
  const bottomLine = fitLineLeastSquares(bottomHits);
  const leftLine = fitLineLeastSquares(leftHits);

  if (topLine && rightLine && bottomLine && leftLine) {
    const tl = intersectLines(topLine[0], topLine[1], leftLine[0], leftLine[1]);
    const tr = intersectLines(topLine[0], topLine[1], rightLine[0], rightLine[1]);
    const br = intersectLines(bottomLine[0], bottomLine[1], rightLine[0], rightLine[1]);
    const bl = intersectLines(bottomLine[0], bottomLine[1], leftLine[0], leftLine[1]);
    if (tl && tr && br && bl) {
      candidates.push(orderQuadPoints([tl, tr, br, bl]));
    }
  }

  let bestQuad: Quad | null = null;
  let bestScore = 0;

  for (const cand of candidates) {
    const s = scoreQuad(cand, grad, gxArr, gyArr, contrast, w, h);
    if (s > bestScore) {
      bestScore = s;
      bestQuad = cand;
    }
  }

  if (bestQuad && bestScore >= 0.24) {
    const snapped = refineQuadCorners(bestQuad, grad, contrast, gxArr, gyArr, w, h);
    const snappedScore = scoreQuad(snapped, grad, gxArr, gyArr, contrast, w, h);
    return {
      quad: snapped,
      confidence: Math.min(1, Math.max(bestScore, snappedScore)),
      detected: true,
    };
  }

  return {
    quad: DEFAULT_GUIDE_QUAD,
    confidence: bestScore,
    detected: false,
  };
}

export function smoothQuad(prev: Quad | null, next: Quad, alpha = 0.35): Quad {
  if (!prev) return next;
  return [
    { x: prev[0].x + (next[0].x - prev[0].x) * alpha, y: prev[0].y + (next[0].y - prev[0].y) * alpha },
    { x: prev[1].x + (next[1].x - prev[1].x) * alpha, y: prev[1].y + (next[1].y - prev[1].y) * alpha },
    { x: prev[2].x + (next[2].x - prev[2].x) * alpha, y: prev[2].y + (next[2].y - prev[2].y) * alpha },
    { x: prev[3].x + (next[3].x - prev[3].x) * alpha, y: prev[3].y + (next[3].y - prev[3].y) * alpha },
  ];
}

export function quadShiftDistance(a: Quad | null, b: Quad): number {
  if (!a) return 1;
  return Math.max(
    dist(a[0], b[0]),
    dist(a[1], b[1]),
    dist(a[2], b[2]),
    dist(a[3], b[3]),
  );
}

/**
 * Solves 8x8 projective homography mapping (0,0),(W,0),(W,H),(0,H) -> srcQuad.
 */
export function solveHomography(
  outW: number,
  outH: number,
  srcPixels: [Point, Point, Point, Point],
): number[] {
  const dst: [Point, Point, Point, Point] = [
    { x: 0, y: 0 },
    { x: outW, y: 0 },
    { x: outW, y: outH },
    { x: 0, y: outH },
  ];

  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const u = dst[i].x;
    const v = dst[i].y;
    const x = srcPixels[i].x;
    const y = srcPixels[i].y;
    A.push([u, v, 1, 0, 0, 0, -x * u, -x * v, x]);
    A.push([0, 0, 0, u, v, 1, -y * u, -y * v, y]);
  }

  for (let col = 0; col < 8; col++) {
    let pivot = col;
    for (let row = col + 1; row < 8; row++) {
      if (Math.abs(A[row][col]) > Math.abs(A[pivot][col])) pivot = row;
    }
    [A[col], A[pivot]] = [A[pivot], A[col]];

    const div = A[col][col];
    if (Math.abs(div) < 1e-10) continue;
    for (let j = col; j < 9; j++) A[col][j] /= div;

    for (let row = 0; row < 8; row++) {
      if (row === col) continue;
      const factor = A[row][col];
      for (let j = col; j < 9; j++) {
        A[row][j] -= factor * A[col][j];
      }
    }
  }

  return A.map((row) => row[8]);
}

function applyUnsharpSharpen(imageData: ImageData, amount = 0.42): void {
  const { width: w, height: h, data } = imageData;
  const copy = new Uint8ClampedArray(data);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const blur =
          (copy[i - w * 4 + c] + copy[i + w * 4 + c] + copy[i - 4 + c] + copy[i + 4 + c]) * 0.25;
        const val = copy[i + c] + (copy[i + c] - blur) * amount;
        data[i + c] = val < 0 ? 0 : val > 255 ? 255 : Math.round(val);
      }
    }
  }
}

function applyEnhancementFilter(imageData: ImageData, filter: ScanFilter): void {
  if (filter === "original") return;
  const { width, height, data } = imageData;
  const len = data.length;

  if (filter === "magic") {
    let minL = 255;
    let maxL = 0;
    for (let i = 0; i < len; i += 4) {
      const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (l < minL) minL = l;
      if (l > maxL) maxL = l;
    }
    const span = Math.max(24, maxL - minL);
    const scale = 255 / span;
    for (let i = 0; i < len; i += 4) {
      data[i] = Math.max(0, Math.min(255, Math.round((data[i] - minL * 0.6) * scale)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round((data[i + 1] - minL * 0.6) * scale)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round((data[i + 2] - minL * 0.6) * scale)));
    }
    applyUnsharpSharpen(imageData, 0.28);
    return;
  }

  // Smooth bilinearly interpolated local white-point envelope for shadow-free OCR readability ("crisp" & "bw")
  const block = Math.max(16, Math.floor(Math.min(width, height) / 14));
  const gw = Math.max(2, Math.ceil(width / block) + 1);
  const gh = Math.max(2, Math.ceil(height / block) + 1);
  const bg = new Float32Array(gw * gh);

  for (let by = 0; by < gh; by++) {
    const cy = Math.min(height - 1, by * block);
    const yStart = Math.max(0, cy - Math.floor(block * 0.75));
    const yEnd = Math.min(height, cy + Math.floor(block * 0.75));
    for (let bx = 0; bx < gw; bx++) {
      const cx = Math.min(width - 1, bx * block);
      const xStart = Math.max(0, cx - Math.floor(block * 0.75));
      const xEnd = Math.min(width, cx + Math.floor(block * 0.75));
      let localMax = 85;
      for (let y = yStart; y < yEnd; y += 2) {
        for (let x = xStart; x < xEnd; x += 2) {
          const p = (y * width + x) * 4;
          const l = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
          if (l > localMax) localMax = l;
        }
      }
      bg[by * gw + bx] = localMax;
    }
  }

  for (let y = 0; y < height; y++) {
    const gyF = Math.min(gh - 1.001, y / block);
    const by0 = Math.floor(gyF);
    const by1 = Math.min(gh - 1, by0 + 1);
    const fy = gyF - by0;
    for (let x = 0; x < width; x++) {
      const gxF = Math.min(gw - 1.001, x / block);
      const bx0 = Math.floor(gxF);
      const bx1 = Math.min(gw - 1, bx0 + 1);
      const fx = gxF - bx0;

      const e00 = bg[by0 * gw + bx0];
      const e10 = bg[by0 * gw + bx1];
      const e01 = bg[by1 * gw + bx0];
      const e11 = bg[by1 * gw + bx1];
      const env =
        (e00 * (1 - fx) + e10 * fx) * (1 - fy) + (e01 * (1 - fx) + e11 * fx) * fy;

      const p = (y * width + x) * 4;
      const gain = 252 / Math.max(90, env);
      if (filter === "crisp") {
        const r = Math.min(255, data[p] * gain);
        const g = Math.min(255, data[p + 1] * gain);
        const b = Math.min(255, data[p + 2] * gain);
        const adj = (v: number) => Math.max(0, Math.min(255, Math.round((v - 128) * 1.2 + 136)));
        data[p] = adj(r);
        data[p + 1] = adj(g);
        data[p + 2] = adj(b);
      } else if (filter === "bw") {
        const l = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) * gain;
        const v = l > 186 ? 255 : Math.max(0, Math.min(255, Math.round((l - 130) * 2.35 + 125)));
        data[p] = v;
        data[p + 1] = v;
        data[p + 2] = v;
      }
    }
  }

  applyUnsharpSharpen(imageData, filter === "crisp" ? 0.38 : 0.3);
}

/**
 * Performs bilinear projective warp on source canvas using normalized Quad corners,
 * applies optional rotation (0/90/180/270) and enhancement filter, and returns output canvas.
 */
export function warpDocumentFromCanvas(
  source: HTMLCanvasElement,
  quad: Quad,
  filter: ScanFilter = "original",
  rotationDeg = 0,
): HTMLCanvasElement {
  const sw = source.width;
  const sh = source.height;
  const srcCtx = source.getContext("2d", { willReadFrequently: true });
  if (!srcCtx) throw new Error("Unable to read source image context");

  const srcPixels: [Point, Point, Point, Point] = [
    { x: quad[0].x * (sw - 1), y: quad[0].y * (sh - 1) },
    { x: quad[1].x * (sw - 1), y: quad[1].y * (sh - 1) },
    { x: quad[2].x * (sw - 1), y: quad[2].y * (sh - 1) },
    { x: quad[3].x * (sw - 1), y: quad[3].y * (sh - 1) },
  ];

  const topW = Math.hypot(srcPixels[1].x - srcPixels[0].x, srcPixels[1].y - srcPixels[0].y);
  const botW = Math.hypot(srcPixels[2].x - srcPixels[3].x, srcPixels[2].y - srcPixels[3].y);
  const leftH = Math.hypot(srcPixels[3].x - srcPixels[0].x, srcPixels[3].y - srcPixels[0].y);
  const rightH = Math.hypot(srcPixels[2].x - srcPixels[1].x, srcPixels[2].y - srcPixels[1].y);

  let outW = Math.round(Math.max(topW, botW));
  let outH = Math.round(Math.max(leftH, rightH));

  const maxDim = 2000;
  const scale = Math.min(1, maxDim / Math.max(outW, outH, 1));
  outW = Math.max(120, Math.round(outW * scale));
  outH = Math.max(120, Math.round(outH * scale));

  const H = solveHomography(outW, outH, srcPixels);
  const srcData = srcCtx.getImageData(0, 0, sw, sh).data;

  const warpedCanvas = document.createElement("canvas");
  warpedCanvas.width = outW;
  warpedCanvas.height = outH;
  const outCtx = warpedCanvas.getContext("2d")!;
  const outImg = outCtx.createImageData(outW, outH);
  const dst = outImg.data;

  for (let v = 0; v < outH; v++) {
    for (let u = 0; u < outW; u++) {
      const denom = H[6] * u + H[7] * v + 1;
      const sx = (H[0] * u + H[1] * v + H[2]) / denom;
      const sy = (H[3] * u + H[4] * v + H[5]) / denom;

      const x0 = Math.max(0, Math.min(sw - 2, Math.floor(sx)));
      const y0 = Math.max(0, Math.min(sh - 2, Math.floor(sy)));
      const fx = Math.max(0, Math.min(1, sx - x0));
      const fy = Math.max(0, Math.min(1, sy - y0));

      const i00 = (y0 * sw + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + sw * 4;
      const i11 = i01 + 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const outIdx = (v * outW + u) * 4;
      dst[outIdx] = Math.round(srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11);
      dst[outIdx + 1] = Math.round(srcData[i00 + 1] * w00 + srcData[i10 + 1] * w10 + srcData[i01 + 1] * w01 + srcData[i11 + 1] * w11);
      dst[outIdx + 2] = Math.round(srcData[i00 + 2] * w00 + srcData[i10 + 2] * w10 + srcData[i01 + 2] * w01 + srcData[i11 + 2] * w11);
      dst[outIdx + 3] = 255;
    }
  }

  applyEnhancementFilter(outImg, filter);
  outCtx.putImageData(outImg, 0, 0);

  const normalizedRot = ((rotationDeg % 360) + 360) % 360;
  if (normalizedRot === 0) return warpedCanvas;

  const rotated = document.createElement("canvas");
  rotated.width = normalizedRot === 90 || normalizedRot === 270 ? outH : outW;
  rotated.height = normalizedRot === 90 || normalizedRot === 270 ? outW : outH;
  const rCtx = rotated.getContext("2d")!;
  rCtx.translate(rotated.width / 2, rotated.height / 2);
  rCtx.rotate((normalizedRot * Math.PI) / 180);
  rCtx.drawImage(warpedCanvas, -outW / 2, -outH / 2);
  return rotated;
}
