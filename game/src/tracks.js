// Track definitions and closed-spline geometry: centerline sampling, curvature, gates.

import { TRACK_WIDTH, mulberry32 } from './config.js';

export const TRACKS = [
  {
    id: 'cinder', name: 'CINDER LOOP', biome: 'desert', laps: 3,
    blurb: 'Desert paperclip: hairpin + S-chicane',
    points: [
      [400, 552], [700, 558], [930, 518], [1040, 440], [1052, 350], [978, 282],
      [892, 312], [826, 262], [816, 182], [722, 118], [662, 102], [562, 152],
      [452, 116], [322, 132], [228, 202], [202, 322], [232, 452], [302, 526],
    ],
  },
  {
    id: 'lagoon', name: 'LAGOON RING', biome: 'lagoon', laps: 3,
    blurb: 'Crescent sweeper around the lagoon',
    points: [
      [360, 552], [660, 572], [920, 538], [1058, 452], [1082, 332], [1002, 232],
      [882, 182], [762, 232], [642, 202], [524, 242], [424, 202], [332, 262],
      [282, 382], [292, 482],
    ],
  },
  {
    id: 'aurora', name: 'AURORA PASS', biome: 'aurora', laps: 3,
    blurb: 'Snow switchbacks under the aurora',
    points: [
      [380, 560], [680, 565], [920, 530], [1032, 450], [1056, 350], [992, 262],
      [902, 216], [802, 242], [732, 182], [642, 226], [566, 166], [482, 212],
      [412, 152], [322, 186], [256, 272], [242, 392], [286, 492],
    ],
  },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrackSpline(trackDef) {
  const pts = trackDef.points;
  const n = pts.length;
  const samples = [];
  const perSegment = 36;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / perSegment);
      samples.push({ x, y, s: 0, tx: 0, ty: 0, nx: 0, ny: 0, curvature: 0 });
    }
  }
  const m = samples.length;
  let length = 0;
  for (let i = 0; i < m; i++) {
    const a = samples[i], b = samples[(i + 1) % m];
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < m; i++) {
    const prev = samples[(i - 1 + m) % m], next = samples[(i + 1) % m], cur = samples[i];
    const dx = next.x - prev.x, dy = next.y - prev.y;
    const d = Math.hypot(dx, dy) || 1;
    cur.tx = dx / d; cur.ty = dy / d;
    cur.nx = -cur.ty; cur.ny = cur.tx;
  }
  for (let i = 0; i < m; i++) {
    const a = samples[(i - 3 + m) % m], b = samples[i], c = samples[(i + 3) % m];
    const angA = Math.atan2(b.y - a.y, b.x - a.x);
    const angB = Math.atan2(c.y - b.y, c.x - b.x);
    let turn = angB - angA;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    const arc = Math.hypot(c.x - a.x, c.y - a.y) || 1;
    b.curvature = Math.abs(turn) / arc;
  }
  // Smooth curvature so braking zones read as zones, not spikes.
  const raw = samples.map((p) => p.curvature);
  for (let i = 0; i < m; i++) {
    let sum = 0;
    for (let k = -4; k <= 4; k++) sum += raw[(i + k + m) % m];
    samples[i].curvature = sum / 9;
  }
  const gates = [0.25, 0.5, 0.75].map((f) => f * length);
  const brakeMarkers = [];
  let lastMarker = -999;
  for (let i = 0; i < m; i++) {
    if (samples[i].curvature > 0.011 && samples[i].s - lastMarker > 130) {
      brakeMarkers.push(samples[i].s);
      lastMarker = samples[i].s;
    }
  }
  const xs = samples.map((p) => p.x), ys = samples.map((p) => p.y);
  const bounds = {
    minX: Math.min(...xs), maxX: Math.max(...xs),
    minY: Math.min(...ys), maxY: Math.max(...ys),
  };
  bounds.cx = (bounds.minX + bounds.maxX) / 2;
  bounds.cy = (bounds.minY + bounds.maxY) / 2;
  return {
    def: trackDef, samples, length, width: TRACK_WIDTH,
    gates, brakeMarkers, decor: scatterDecor(samples, trackDef), bounds,
  };
}

export function trackPointAt(track, s) {
  const m = track.samples.length;
  const wrapped = ((s % track.length) + track.length) % track.length;
  let lo = 0, hi = m - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.samples[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  const a = track.samples[lo], b = track.samples[(lo + 1) % m];
  const segLen = ((b.s - a.s) + track.length) % track.length || 1;
  const t = (wrapped - a.s) / segLen;
  return {
    x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
    tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny,
    curvature: a.curvature + (b.curvature - a.curvature) * t,
    index: lo,
  };
}

export function curvatureAt(track, s) {
  return trackPointAt(track, s).curvature;
}

export function maxCurvatureAhead(track, s, distance) {
  let worst = 0;
  for (let d = 0; d <= distance; d += 18) {
    const c = curvatureAt(track, s + d);
    if (c > worst) worst = c;
  }
  return worst;
}

export function locateOnTrack(track, x, y, hintIndex) {
  const m = track.samples.length;
  let best = hintIndex || 0, bestDist = Infinity;
  const search = (from, to) => {
    for (let i = from; i <= to; i++) {
      const idx = ((i % m) + m) % m;
      const p = track.samples[idx];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bestDist) { bestDist = d; best = idx; }
    }
  };
  if (hintIndex === undefined || hintIndex === null) search(0, m - 1);
  else search(hintIndex - 40, hintIndex + 40);
  const p = track.samples[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  const along = (x - p.x) * p.tx + (y - p.y) * p.ty;
  return { index: best, s: p.s + along, lateral, distance: Math.sqrt(bestDist) };
}

function scatterDecor(samples, trackDef) {
  const rng = mulberry32(trackDef.id.length * 977 + 41);
  const decor = [];
  let guard = 0;
  while (decor.length < 46 && guard++ < 900) {
    const x = 30 + rng() * 1220, y = 30 + rng() * 660;
    let clear = true;
    for (let i = 0; i < samples.length; i += 6) {
      const p = samples[i];
      if ((p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < 78 * 78) { clear = false; break; }
    }
    if (clear) decor.push({ x, y, kind: Math.floor(rng() * 3), size: 0.7 + rng() * 0.7, rot: rng() * 6.28 });
  }
  return decor;
}
