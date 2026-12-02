// Rainline GP — weather: rain streaks, spray, splashes and skid marks.
//
// Rain is drawn in screen space (streaks falling diagonally with the
// wind), so it reads at any camera position. Spray and splashes live in
// world space and trail the cars. Skid marks are persistent world-space
// strokes that fade over a lap — the visible history of every drift.

import { VIEW_W, VIEW_H } from './config.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeWeather(seed) {
  const rand = mulberry32(seed);
  const drops = [];
  for (let i = 0; i < 160; i++) {
    drops.push({
      x: rand() * VIEW_W,
      y: rand() * VIEW_H,
      len: 12 + rand() * 14,
      speed: 620 + rand() * 380,
    });
  }
  const spray = []; // world-space particles: { x, y, vx, vy, life, size }
  const skids = []; // world-space strokes: { x1, y1, x2, y2, life }
  const splashes = []; // expanding rings where rain hits the track

  return {
    intensity: 0.45,
    drops,
    spray,
    skids,
    splashes,

    setIntensity(v) {
      this.intensity = v;
    },

    // Advance the rain. `dt` seconds; `cam` is the camera { x, y } so
    // splashes can be seeded near the visible road.
    update(dt, cam) {
      const count = Math.floor(drops.length * Math.min(1, this.intensity));
      for (let i = 0; i < count; i++) {
        const d = drops[i];
        d.y += d.speed * dt;
        d.x += d.speed * 0.22 * dt;
        if (d.y > VIEW_H) {
          d.y = -20;
          d.x = Math.random() * VIEW_W;
        }
        if (d.x > VIEW_W) d.x = -10;
      }
      // A few splashes where drops land, near the camera.
      if (Math.random() < this.intensity * 22 * dt) {
        splashes.push({
          x: cam.x - VIEW_W / 2 + Math.random() * VIEW_W,
          y: cam.y - VIEW_H / 2 + Math.random() * VIEW_H,
          r: 2,
          life: 0.5,
        });
      }
      for (let i = splashes.length - 1; i >= 0; i--) {
        const s = splashes[i];
        s.r += 26 * dt;
        s.life -= dt;
        if (s.life <= 0) splashes.splice(i, 1);
      }
      for (let i = spray.length - 1; i >= 0; i--) {
        const p = spray[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 1 - 2.2 * dt;
        p.vy *= 1 - 2.2 * dt;
        p.life -= dt;
        if (p.life <= 0) spray.splice(i, 1);
      }
      for (let i = skids.length - 1; i >= 0; i--) {
        skids[i].life -= dt * 0.02;
        if (skids[i].life <= 0) skids.splice(i, 1);
      }
      if (skids.length > 900) skids.splice(0, skids.length - 900);
    },

    // A burst of spray behind a drifting or speeding car.
    addSpray(x, y, angle, amount, spread) {
      for (let i = 0; i < amount; i++) {
        const a = angle + Math.PI + (Math.random() - 0.5) * spread;
        const sp = 60 + Math.random() * 160;
        spray.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.35 + Math.random() * 0.3,
          size: 2 + Math.random() * 3,
        });
      }
    },

    // Record one rear-wheel skid segment for a drifting car.
    addSkid(x1, y1, x2, y2) {
      skids.push({ x1, y1, x2, y2, life: 1 });
    },

    // Draw the rain streaks over the whole screen.
    drawRain(ctx) {
      const count = Math.floor(drops.length * Math.min(1, this.intensity));
      ctx.strokeStyle = 'rgba(170, 200, 255, 0.32)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const d = drops[i];
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * 0.22, d.y + d.len);
      }
      ctx.stroke();
    },

    // Draw world-space spray, splashes and skid marks (call inside the
    // camera transform).
    drawWorld(ctx) {
      ctx.strokeStyle = 'rgba(8, 10, 16, 0.8)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const s of skids) {
        ctx.globalAlpha = Math.min(1, s.life) * 0.85;
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      for (const p of spray) {
        ctx.globalAlpha = Math.max(0, p.life) * 0.5;
        ctx.fillStyle = '#bcd4ff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const s of splashes) {
        ctx.globalAlpha = Math.max(0, s.life) * 0.4;
        ctx.strokeStyle = '#9db8e8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.r, s.r * 0.4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
  };
}
