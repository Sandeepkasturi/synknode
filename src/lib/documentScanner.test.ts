import { describe, expect, test } from "bun:test";
import {
  computeVisibleVideoCrop,
  detectDocumentQuad,
  orderQuadPoints,
  solveHomography,
} from "./documentScanner";

function makeSyntheticCardImage(w = 200, h = 150) {
  const data = new Uint8ClampedArray(w * h * 4);
  // Dark slate desk background (#1e293b)
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = 30;
    data[i * 4 + 1] = 41;
    data[i * 4 + 2] = 59;
    data[i * 4 + 3] = 255;
  }

  // White document rectangle from x:[40..160], y:[25..125]
  for (let y = 25; y <= 125; y++) {
    for (let x = 40; x <= 160; x++) {
      const idx = (y * w + x) * 4;
      data[idx] = 248;
      data[idx + 1] = 250;
      data[idx + 2] = 252;
    }
  }

  return { width: w, height: h, data } as unknown as ImageData;
}

describe("document scanner edge detection and homography", () => {
  test("orders arbitrary 4 corners clockwise starting at top-left", () => {
    const ordered = orderQuadPoints([
      { x: 0.8, y: 0.8 },
      { x: 0.2, y: 0.2 },
      { x: 0.2, y: 0.8 },
      { x: 0.8, y: 0.2 },
    ]);
    expect(ordered).toEqual([
      { x: 0.2, y: 0.2 },
      { x: 0.8, y: 0.2 },
      { x: 0.8, y: 0.8 },
      { x: 0.2, y: 0.8 },
    ]);
  });

  test("detects document card edges accurately from contrasting desk frame", () => {
    const img = makeSyntheticCardImage(200, 150);
    const res = detectDocumentQuad(img);
    expect(res.detected).toBe(true);
    expect(res.confidence).toBeGreaterThan(0.35);

    // Expected normalized bounds: x in [0.20, 0.80], y in [0.167, 0.833]
    expect(res.quad[0].x).toBeGreaterThan(0.16);
    expect(res.quad[0].x).toBeLessThan(0.24);
    expect(res.quad[2].x).toBeGreaterThan(0.76);
    expect(res.quad[2].x).toBeLessThan(0.84);
  });

  test("locks accurately onto tilted perspective quadrilateral even with clutter on desk edge", () => {
    const w = 220;
    const h = 160;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        // Wood-textured subtle background
        const grain = Math.sin(y * 0.4) * 6;
        data[i] = 75 + grain;
        data[i + 1] = 62 + grain;
        data[i + 2] = 52 + grain;
        data[i + 3] = 255;
      }
    }
    // Stray desk pen bar along very left border to confuse naive ray-hitters
    for (let y = 10; y < 140; y++) {
      for (let x = 4; x < 12; x++) {
        const i = (y * w + x) * 4;
        data[i] = 210; data[i + 1] = 210; data[i + 2] = 210;
      }
    }
    // Tilted paper quad: TL(52,24), TR(178,34), BR(190,136), BL(42,126)
    const poly = [
      { x: 52, y: 24 },
      { x: 178, y: 34 },
      { x: 190, y: 136 },
      { x: 42, y: 126 },
    ];
    const insidePoly = (px: number, py: number) => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].x, yi = poly[i].y;
        const xj = poly[j].x, yj = poly[j].y;
        if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
          inside = !inside;
        }
      }
      return inside;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (insidePoly(x, y)) {
          const i = (y * w + x) * 4;
          data[i] = 245; data[i + 1] = 246; data[i + 2] = 248;
        }
      }
    }

    const res = detectDocumentQuad({ width: w, height: h, data } as unknown as ImageData);
    expect(res.detected).toBe(true);
    // TL ~(0.236, 0.15), BR ~(0.864, 0.85) — must lock paper and ignore left clutter pen
    expect(res.quad[0].x).toBeGreaterThan(0.18);
    expect(res.quad[0].x).toBeLessThan(0.3);
    expect(res.quad[2].x).toBeGreaterThan(0.78);
    expect(res.quad[2].x).toBeLessThan(0.92);
  });

  test("solves projective homography mapping destination rectangle back to source quad", () => {
    const srcQuad: [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }] = [
      { x: 120, y: 80 },
      { x: 520, y: 95 },
      { x: 540, y: 410 },
      { x: 95, y: 390 },
    ];
    const W = 400;
    const H = 300;
    const mat = solveHomography(W, H, srcQuad);
    const mapPt = (u: number, v: number) => {
      const d = mat[6] * u + mat[7] * v + 1;
      return {
        x: (mat[0] * u + mat[1] * v + mat[2]) / d,
        y: (mat[3] * u + mat[4] * v + mat[5]) / d,
      };
    };

    expect(mapPt(0, 0).x).toBeCloseTo(120, 3);
    expect(mapPt(0, 0).y).toBeCloseTo(80, 3);
    expect(mapPt(W, 0).x).toBeCloseTo(520, 3);
    expect(mapPt(W, H).y).toBeCloseTo(410, 3);
    expect(mapPt(0, H).x).toBeCloseTo(95, 3);
  });

  test("ignores internal dark horizontal text lines inside paper and locks onto outer border", () => {
    const w = 220;
    const h = 160;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      data[i * 4] = 58;
      data[i * 4 + 1] = 44;
      data[i * 4 + 2] = 36;
      data[i * 4 + 3] = 255;
    }
    // White page [44..176] x [20..140]
    for (let y = 20; y <= 140; y++) {
      for (let x = 44; x <= 176; x++) {
        const i = (y * w + x) * 4;
        data[i] = 246;
        data[i + 1] = 247;
        data[i + 2] = 250;
      }
    }
    // Strong internal resume text/divider bars inside page
    for (const barY of [48, 72, 96, 118]) {
      for (let y = barY; y < barY + 2; y++) {
        for (let x = 58; x <= 162; x++) {
          const i = (y * w + x) * 4;
          data[i] = 30;
          data[i + 1] = 35;
          data[i + 2] = 45;
        }
      }
    }

    const res = detectDocumentQuad({ width: w, height: h, data } as unknown as ImageData);
    expect(res.detected).toBe(true);
    expect(res.quad[0].y).toBeLessThan(0.18);
    expect(res.quad[2].y).toBeGreaterThan(0.82);
  });

  test("computes object-cover visible video crop cleanly for mobile portrait viewports", () => {
    // 1920x1080 landscape stream displayed inside 390x844 portrait screen
    const crop = computeVisibleVideoCrop(1920, 1080, 390, 844);
    expect(crop.sh).toBe(1080);
    expect(Math.round(crop.sw)).toBe(Math.round(1080 * (390 / 844)));
    expect(crop.sx).toBeGreaterThan(600);
  });
});
