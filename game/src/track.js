// Rainline GP — the Vireo Loop: spline geometry, lap checkpoints, puddles
// and the track's own drawing.
//
// The centreline is a closed Catmull-Rom spline through TRACK_POINTS,
// sampled into TRACK_SAMPLES evenly spaced points. Every car finds its
// place on the track by the nearest sample to where it was a moment ago,
// so progress, laps and the racing line all come from one lookup.

import {
  TRACK_POINTS, TRACK_HALF_WIDTH, TRACK_SAMPLES, CHECKPOINTS,
} from './config.js';

// --- spline ----------------------------------------------------------------
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const n = TRACK_POINTS.length;
  const raw = [];
  const per = Math.max(4, Math.floor(TRACK_SAMPLES / n));
  for (let i = 0; i < n; i++) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let j = 0; j < per; j++) raw.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  // Resample to even spacing so "distance along the track" is honest.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[cum.length - 1];
  const samples = [];
  let seg = 0;
  for (let k = 0; k < TRACK_SAMPLES; k++) {
    const target = (total * k) / TRACK_SAMPLES;
    while (seg < cum.length - 2 && cum[seg + 1] < target) seg++;
    const a = raw[seg % raw.length];
    const b = raw[(seg + 1) % raw.length];
    const span = cum[seg + 1] - cum[seg] || 1;
    const f = (target - cum[seg]) / span;
    samples.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f });
  }
  // Tangent and curvature per sample, for steering and braking.
  for (let k = 0; k < TRACK_SAMPLES; k++) {
    const a = samples[(k - 1 + TRACK_SAMPLES) % TRACK_SAMPLES];
    const b = samples[(k + 1) % TRACK_SAMPLES];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    samples[k].tx = dx / len;
    samples[k].ty = dy / len;
    samples[k].angle = Math.atan2(dy, dx);
    const ahead = samples[(k + 12) % TRACK_SAMPLES];
    let turn = ahead.angle - samples[k].angle;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    samples[k].curvature = turn;
  }
  return { samples, length: total };
}

export const TRACK = buildSamples();
export const TRACK_LENGTH = TRACK.length;

// Checkpoint gates: sample indices that must be crossed in order. The
// start/finish gate is index 0; a lap counts only after every gate.
export const GATE_INDICES = [];
for (let g = 0; g < CHECKPOINTS; g++) {
  GATE_INDICES.push(Math.floor((TRACK_SAMPLES * g) / CHECKPOINTS));
}

// --- placement -------------------------------------------------------------
// Nearest sample to (x, y), searching locally around a previous index so
// the lookup stays cheap and never jumps across the track.
export function nearestSample(x, y, hint) {
  const S = TRACK.samples;
  let best = hint;
  let bestD = Infinity;
  const window = 24;
  for (let k = -window; k <= window; k++) {
    const i = (((hint + k) % TRACK_SAMPLES) + TRACK_SAMPLES) % TRACK_SAMPLES;
    const dx = S[i].x - x;
    const dy = S[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the car is far from its hint (respawn, staging), scan the whole loop.
  if (bestD > 220 * 220) {
    for (let i = 0; i < TRACK_SAMPLES; i++) {
      const dx = S[i].x - x;
      const dy = S[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// A point on the track: sample `index`, pushed sideways by `lateral` units.
export function pointAt(index, lateral) {
  const s = TRACK.samples[((index % TRACK_SAMPLES) + TRACK_SAMPLES) % TRACK_SAMPLES];
  return { x: s.x - s.ty * lateral, y: s.y + s.tx * lateral, angle: s.angle };
}

// --- puddles ---------------------------------------------------------------
// Fixed puddles on the racing line: darker wet patches that steal grip.
// Deterministic, so every race has the same hazards to learn.
export const PUDDLES = [
  { index: 96, lateral: -18, r: 30 },
  { index: 210, lateral: 22, r: 26 },
  { index: 330, lateral: -8, r: 34 },
  { index: 418, lateral: 14, r: 28 },
  { index: 512, lateral: -24, r: 30 },
  { index: 606, lateral: 6, r: 26 },
  { index: 668, lateral: -16, r: 32 },
];

export function inPuddle(x, y) {
  for (const p of PUDDLES) {
    const c = pointAt(p.index, p.lateral);
    if ((x - c.x) ** 2 + (y - c.y) ** 2 < p.r * p.r) return true;
  }
  return false;
}

// --- bounds ----------------------------------------------------------------
export function trackBounds() {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of TRACK.samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  return { minX: minX - 260, minY: minY - 260, maxX: maxX + 260, maxY: maxY + 260 };
}

// --- drawing ---------------------------------------------------------------
// Draw the asphalt, edge lines, corner curbs, puddles and the checkered
// start/finish line. `ctx` is already translated to the camera.
export function drawTrack(ctx) {
  const S = TRACK.samples;
  const w = TRACK_HALF_WIDTH;

  // Asphalt ribbon.
  ctx.beginPath();
  for (let i = 0; i <= TRACK_SAMPLES; i++) {
    const s = S[i % TRACK_SAMPLES];
    const px = s.x - s.ty * w;
    const py = s.y + s.tx * w;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  for (let i = TRACK_SAMPLES; i >= 0; i--) {
    const s = S[i % TRACK_SAMPLES];
    const px = s.x + s.ty * w;
    const py = s.y - s.tx * w;
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#232833';
  ctx.fill();

  // Wet sheen: a lighter inner ribbon so the rain has something to shine on.
  ctx.beginPath();
  for (let i = 0; i <= TRACK_SAMPLES; i++) {
    const s = S[i % TRACK_SAMPLES];
    const px = s.x - s.ty * (w - 14);
    const py = s.y + s.tx * (w - 14);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  for (let i = TRACK_SAMPLES; i >= 0; i--) {
    const s = S[i % TRACK_SAMPLES];
    const px = s.x + s.ty * (w - 14);
    const py = s.y - s.tx * (w - 14);
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#2a3040';
  ctx.fill();

  // Edge lines.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= TRACK_SAMPLES; i++) {
      const s = S[i % TRACK_SAMPLES];
      const px = s.x - s.ty * w * side;
      const py = s.y + s.tx * w * side;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = 'rgba(232, 232, 232, 0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Red/white curbs where the track bends hard.
  for (let i = 0; i < TRACK_SAMPLES; i += 2) {
    const s = S[i];
    if (Math.abs(s.curvature) < 0.055) continue;
    const seg = Math.floor(i / 14) % 2 === 0;
    ctx.fillStyle = seg ? '#d84040' : '#e8e8e8';
    for (const side of [-1, 1]) {
      const cx = s.x - s.ty * (w + 5) * side;
      const cy = s.y + s.tx * (w + 5) * side;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.angle);
      ctx.fillRect(-7, -4, 14, 8);
      ctx.restore();
    }
  }

  // Puddles: dark ellipses with a pale rim, lying on the racing line.
  for (const p of PUDDLES) {
    const c = pointAt(p.index, p.lateral);
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, p.r, p.r * 0.55, TRACK.samples[p.index].angle, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 18, 34, 0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(150, 190, 255, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Start/finish: a checkered band across the asphalt at sample 0.
  const s0 = S[0];
  const nx = -s0.ty;
  const ny = s0.tx;
  for (let row = -1; row <= 1; row++) {
    for (let col = 0; col < 8; col++) {
      const across = -w + (col + 0.5) * ((2 * w) / 8);
      const along = row * 7;
      const px = s0.x + nx * across + s0.tx * along;
      const py = s0.y + ny * across + s0.ty * along;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f2f2f2' : '#141414';
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(s0.angle);
      ctx.fillRect(-8, -3.5, 16, 7);
      ctx.restore();
    }
  }
}

// The world beyond the asphalt: city blocks, harbour water and grass, so
// the track sits in a place rather than on a blank sheet.
export function drawSurroundings(ctx) {
  const b = trackBounds();
  ctx.fillStyle = '#12241c';
  ctx.fillRect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);

  // Harbour water along the top-right edge.
  ctx.fillStyle = '#0a2036';
  ctx.beginPath();
  ctx.moveTo(1500, 240); ctx.lineTo(2560, 180); ctx.lineTo(2560, 560);
  ctx.lineTo(2050, 620); ctx.lineTo(1780, 480); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#16456b';
  ctx.lineWidth = 3;
  ctx.stroke();

  // City blocks: dark slabs with lit windows, kept clear of the asphalt.
  const blocks = [
    [520, 640, 220, 150], [820, 600, 260, 130], [1180, 640, 200, 120],
    [560, 1000, 180, 160], [900, 1080, 240, 140], [1500, 560, 220, 130],
    [1750, 980, 260, 150], [600, 1560, 300, 130], [1500, 1560, 320, 130],
    [1980, 700, 180, 120], [420, 820, 150, 130],
  ];
  for (const [bx, by, bw, bh] of blocks) {
    ctx.fillStyle = '#101728';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#1d2a44';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    // A few lit windows.
    ctx.fillStyle = 'rgba(255, 207, 63, 0.5)';
    for (let k = 0; k < 5; k++) {
      const wx = bx + 14 + ((k * 47 + bx) % (bw - 28));
      const wy = by + 12 + ((k * 31 + by) % (bh - 24));
      ctx.fillRect(wx, wy, 7, 9);
    }
  }

  // Street lamps ringing the circuit.
  ctx.fillStyle = '#ffcf3f';
  for (let i = 0; i < TRACK_SAMPLES; i += 30) {
    const s = TRACK.samples[i];
    ctx.beginPath();
    ctx.arc(s.x - s.ty * (TRACK_HALF_WIDTH + 26), s.y + s.tx * (TRACK_HALF_WIDTH + 26), 3, 0, Math.PI * 2);
    ctx.fill();
  }
}
