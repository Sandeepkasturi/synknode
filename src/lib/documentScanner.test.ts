import { describe, expect, test } from "bun:test";
import { detectDocumentQuad, orderQuadPoints, solveHomography } from "./documentScanner";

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
});
