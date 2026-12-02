// Rainline GP — rendering: the world, the cars, the HUD, the minimap and
// the menus, all on one canvas.
//
// The camera follows the player without rotating, so the track keeps its
// shape on screen. The HUD lives at the screen edges and never covers the
// road. Cars are drawn as distinct silhouettes — hatch, coupe, GT, estate
// — with headlight cones, because this is a night race in the rain.

import { VIEW_W, VIEW_H, PALETTE, TOTAL_LAPS, PLAYER_CARS, TRACK_SAMPLES } from './config.js';
import { TRACK, drawTrack, drawSurroundings, pointAt } from './track.js';
import { kmh } from './car.js';
import { formatTime, ordinal } from './race.js';

// --- cars ------------------------------------------------------------------
// Draw one car at its position and heading. The silhouette differs by
// shape: the hatch is short and tall, the GT long and low with a spoiler,
// the coupe in between, the estate long with a squared tail.
export function drawCar(ctx, car) {
  const shape = car.def.shape ?? 'coupe';
  const len = shape === 'gt' ? 40 : shape === 'estate' ? 42 : shape === 'hatch' ? 32 : 36;
  const wid = shape === 'hatch' ? 19 : 17;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);

  // Headlight cones: two pale wedges ahead of the car.
  ctx.fillStyle = 'rgba(255, 240, 190, 0.10)';
  ctx.beginPath();
  ctx.moveTo(len / 2, -wid / 2 + 3);
  ctx.lineTo(len / 2 + 95, -26);
  ctx.lineTo(len / 2 + 95, 26);
  ctx.lineTo(len / 2, wid / 2 - 3);
  ctx.closePath();
  ctx.fill();

  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.roundRect(-len / 2 + 2, -wid / 2 + 3, len, wid, 6);
  ctx.fill();

  // Body.
  ctx.fillStyle = car.def.color;
  ctx.beginPath();
  ctx.roundRect(-len / 2, -wid / 2, len, wid, 6);
  ctx.fill();
  // Nose taper.
  ctx.beginPath();
  ctx.moveTo(len / 2 - 6, -wid / 2);
  ctx.lineTo(len / 2 + 3, -wid / 2 + 5);
  ctx.lineTo(len / 2 + 3, wid / 2 - 5);
  ctx.lineTo(len / 2 - 6, wid / 2);
  ctx.closePath();
  ctx.fill();

  // Roof + windshield.
  ctx.fillStyle = car.def.accent;
  const roofLen = shape === 'estate' ? len * 0.62 : len * 0.42;
  ctx.beginPath();
  ctx.roundRect(-roofLen / 2 + 1, -wid / 2 + 4, roofLen, wid - 8, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 220, 255, 0.85)';
  ctx.fillRect(len / 2 - 12, -wid / 2 + 4, 5, wid - 8);

  // Spoiler on the GT and the coupe.
  if (shape === 'gt' || shape === 'coupe') {
    ctx.fillStyle = car.def.accent;
    ctx.fillRect(-len / 2 - 3, -wid / 2 - 1, 4, wid + 2);
  }
  // Roof light on the estate (the pace car look).
  if (shape === 'estate') {
    ctx.fillStyle = '#ffcf3f';
    ctx.fillRect(-4, -3, 8, 6);
  }

  // Headlights and tail lights.
  ctx.fillStyle = '#fff6c8';
  ctx.fillRect(len / 2 + 1, -wid / 2 + 3, 2, 4);
  ctx.fillRect(len / 2 + 1, wid / 2 - 7, 2, 4);
  ctx.fillStyle = '#ff2e2e';
  ctx.fillRect(-len / 2 - 1, -wid / 2 + 3, 2, 4);
  ctx.fillRect(-len / 2 - 1, wid / 2 - 7, 2, 4);

  // Player marker: a small chevron above the player's car.
  ctx.restore();
}

// --- HUD -------------------------------------------------------------------
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(159, 176, 216, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

// Speed lines at the screen edges when the player is flat out.
function drawSpeedLines(ctx, speed) {
  const f = Math.max(0, (Math.abs(speed) - 420) / 220);
  if (f <= 0) return;
  ctx.strokeStyle = `rgba(200, 220, 255, ${0.35 * f})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const y = ((i * 97 + 40) % VIEW_H);
    const x0 = i % 2 === 0 ? 0 : VIEW_W;
    const len = 40 + f * 90;
    const dir = i % 2 === 0 ? 1 : -1;
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + dir * len, y);
  }
  ctx.stroke();
}

// Countdown lights: three red lamps that light in turn, then green.
export function drawCountdown(ctx, lights, racing) {
  const cx = VIEW_W / 2;
  const cy = 150;
  panel(ctx, cx - 110, cy - 42, 220, 84);
  for (let i = 0; i < 3; i++) {
    const x = cx - 64 + i * 64;
    const lit = racing ? false : i < lights;
    ctx.beginPath();
    ctx.arc(x, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = lit ? '#ff2e2e' : '#3a1520';
    ctx.fill();
    ctx.strokeStyle = '#5a2430';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (lit) {
      ctx.beginPath();
      ctx.arc(x, cy, 28, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 46, 46, 0.35)';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }
  if (racing) {
    text(ctx, 'GO!', cx, cy + 12, 44, PALETTE.hudGreen, 'center', '800');
  }
}

export function drawGoFlash(ctx, t) {
  ctx.globalAlpha = Math.max(0, 1 - t / 0.9);
  ctx.fillStyle = '#7dff6a';
  ctx.font = '800 120px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GO!', VIEW_W / 2, VIEW_H / 2 - 40);
  ctx.globalAlpha = 1;
}

// The minimap: the whole loop, small, bottom-right, with dots for cars.
export function drawMinimap(ctx, race) {
  const mw = 210;
  const mh = 150;
  const x0 = VIEW_W - mw - 18;
  const y0 = VIEW_H - mh - 18;
  panel(ctx, x0, y0, mw, mh);
  const b = { minX: 40, minY: 180, maxX: 2500, maxY: 1660 };
  const sx = (mw - 24) / (b.maxX - b.minX);
  const sy = (mh - 24) / (b.maxY - b.minY);
  const scale = Math.min(sx, sy);
  const ox = x0 + 12;
  const oy = y0 + 12;
  ctx.beginPath();
  for (let i = 0; i <= TRACK_SAMPLES; i++) {
    const s = TRACK.samples[i % TRACK_SAMPLES];
    const px = ox + (s.x - b.minX) * scale;
    const py = oy + (s.y - b.minY) * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = '#8fa8d8';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Start line tick.
  const s0 = TRACK.samples[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + (s0.x - b.minX) * scale - 3, oy + (s0.y - b.minY) * scale - 3, 6, 6);
  // Dots: rivals grey, player amber with a ring.
  for (const car of race.cars) {
    const px = ox + (car.x - b.minX) * scale;
    const py = oy + (car.y - b.minY) * scale;
    const isPlayer = car === race.cars[race.playerIndex];
    ctx.beginPath();
    ctx.arc(px, py, isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = isPlayer ? PALETTE.hudAmber : car.def.color;
    ctx.fill();
    if (isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

// The race HUD: lap, position, speed, times — all at the screen edges.
// `cam` is the camera { x, y }, used for the off-track recovery arrow.
export function drawHUD(ctx, race, player, cam) {
  const pos = race.playerPosition();
  // Top-left: lap + position.
  panel(ctx, 16, 14, 250, 86);
  text(ctx, `LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 32, 48, 26, PALETTE.hudText, 'left', '800');
  text(ctx, ordinal(pos), 32, 82, 22, pos === 1 ? PALETTE.hudGreen : PALETTE.hudText, 'left', '800');
  text(ctx, `of ${race.cars.length}`, 108, 82, 16, PALETTE.hudDim);

  // Top-right: speed, big.
  panel(ctx, VIEW_W - 236, 14, 220, 86);
  text(ctx, `${kmh(player)}`, VIEW_W - 52, 66, 44, PALETTE.hudText, 'right', '800');
  text(ctx, 'km/h', VIEW_W - 52, 90, 15, PALETTE.hudDim, 'right');
  if (player.offTrack) text(ctx, 'OFF TRACK', VIEW_W - 146, 40, 13, PALETTE.hudRed, 'center', '700');
  if (player.inPuddleNow) text(ctx, 'PUDDLE!', VIEW_W - 146, 40, 13, '#7db8ff', 'center', '700');

  // Top-centre: race time + best lap.
  panel(ctx, VIEW_W / 2 - 130, 14, 260, 56);
  text(ctx, formatTime(race.raceTime), VIEW_W / 2, 40, 22, PALETTE.hudText, 'center', '700');
  text(ctx, `BEST ${formatTime(race.bestLap)}`, VIEW_W / 2, 60, 13, PALETTE.hudDim, 'center');
  if (player.lastLapTime) {
    text(ctx, `LAST ${formatTime(player.lastLapTime)}`, VIEW_W / 2, 78, 13, PALETTE.hudDim, 'center');
  }

  // Off track? Point an arrow at the nearest piece of asphalt, so the
  // driver can find the road again instead of circling the dark.
  if (player.offTrack) {
    const spot = pointAt(player.sample, 0);
    const sx = VIEW_W / 2 + (spot.x - cam.x);
    const sy = VIEW_H / 2 + (spot.y - cam.y);
    const m = 80;
    const cx = Math.max(m, Math.min(VIEW_W - m, sx));
    const cy = Math.max(m, Math.min(VIEW_H - m, sy));
    const ang = Math.atan2(sy - VIEW_H / 2, sx - VIEW_W / 2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-14, -16);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-14, 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(ctx, 'BACK TO THE TRACK  —  press R to reset onto the road', VIEW_W / 2, VIEW_H - 92, 18, PALETTE.hudAmber, 'center', '700');
  }

  // Centre message (lap changes, warnings).
  if (race.messageT > 0) {
    ctx.globalAlpha = Math.min(1, race.messageT);
    text(ctx, race.message, VIEW_W / 2, 200, 30, PALETTE.hudAmber, 'center', '800');
    ctx.globalAlpha = 1;
  }
  if (race.wrongWay) {
    text(ctx, 'WRONG WAY!', VIEW_W / 2, 240, 34, PALETTE.hudRed, 'center', '800');
  }
  drawSpeedLines(ctx, player.speed);
  drawMinimap(ctx, race);
}

// --- menus -----------------------------------------------------------------
export function drawTitle(ctx, mouseX, mouseY) {
  ctx.fillStyle = 'rgba(6, 9, 18, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'RAINLINE GP', VIEW_W / 2, 190, 92, '#f2f5ff', 'center', '800');
  text(ctx, 'A NIGHT STREET CIRCUIT IN THE RAIN', VIEW_W / 2, 232, 22, PALETTE.hudAmber, 'center', '700');
  text(ctx, 'Vireo Loop  •  3 laps  •  6 cars  •  the rain gets heavier every lap', VIEW_W / 2, 268, 18, PALETTE.hudDim, 'center');
  const bx = VIEW_W / 2 - 170;
  const by = 330;
  const hover = mouseX > bx && mouseX < bx + 340 && mouseY > by && mouseY < by + 64;
  ctx.fillStyle = hover ? '#ffd94d' : PALETTE.hudAmber;
  ctx.beginPath();
  ctx.roundRect(bx, by, 340, 64, 12);
  ctx.fill();
  text(ctx, 'CHOOSE YOUR CAR  →', VIEW_W / 2, by + 42, 26, '#141414', 'center', '800');
  text(ctx, 'Arrows / WASD to drive  •  brake early, drift the hairpin, mind the puddles', VIEW_W / 2, 470, 17, PALETTE.hudDim, 'center');
  text(ctx, 'M mute  •  R restart  •  Esc title', VIEW_W / 2, 500, 15, PALETTE.hudDim, 'center');
  return { x: bx, y: by, w: 340, h: 64 };
}

export function drawCarSelect(ctx, selected, mouseX, mouseY) {
  ctx.fillStyle = 'rgba(6, 9, 18, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'CHOOSE YOUR CAR', VIEW_W / 2, 110, 48, '#f2f5ff', 'center', '800');
  text(ctx, 'Each one drives differently in the wet. Pick the one that suits you.', VIEW_W / 2, 146, 17, PALETTE.hudDim, 'center');
  const cards = [];
  const cw = 330;
  const ch = 300;
  const gap = 26;
  const total = PLAYER_CARS.length * cw + (PLAYER_CARS.length - 1) * gap;
  let x = (VIEW_W - total) / 2;
  const y = 200;
  PLAYER_CARS.forEach((car, i) => {
    const hover = mouseX > x && mouseX < x + cw && mouseY > y && mouseY < y + ch;
    const isSel = selected === i;
    ctx.fillStyle = isSel ? 'rgba(255, 207, 63, 0.16)' : 'rgba(16, 22, 40, 0.9)';
    ctx.beginPath();
    ctx.roundRect(x, y, cw, ch, 14);
    ctx.fill();
    ctx.strokeStyle = isSel ? PALETTE.hudAmber : hover ? '#5a6c96' : 'rgba(159, 176, 216, 0.3)';
    ctx.lineWidth = isSel ? 3 : 1.5;
    ctx.stroke();
    // The car, drawn big, seen from above.
    ctx.save();
    ctx.translate(x + cw / 2, y + 96);
    ctx.rotate(-Math.PI / 2);
    drawCar(ctx, { def: car, x: 0, y: 0, angle: 0 });
    ctx.restore();
    text(ctx, car.name, x + cw / 2, y + 180, 28, '#f2f5ff', 'center', '800');
    text(ctx, car.blurb, x + cw / 2, y + 214, 15, PALETTE.hudDim, 'center');
    text(ctx, `TOP ${Math.round(car.topSpeed * 0.36)} km/h`, x + 24, y + 252, 16, PALETTE.hudText, 'left', '700');
    text(ctx, `GRIP ${car.grip.toFixed(2)}`, x + cw - 24, y + 252, 16, PALETTE.hudText, 'right', '700');
    cards.push({ x, y, w: cw, h: ch, index: i });
    x += cw + gap;
  });
  const bx = VIEW_W / 2 - 170;
  const by = 540;
  const hoverGo = mouseX > bx && mouseX < bx + 340 && mouseY > by && mouseY < by + 64;
  ctx.fillStyle = hoverGo ? '#ffd94d' : PALETTE.hudAmber;
  ctx.beginPath();
  ctx.roundRect(bx, by, 340, 64, 12);
  ctx.fill();
  text(ctx, 'TO THE GRID  →', VIEW_W / 2, by + 42, 26, '#141414', 'center', '800');
  return { cards, go: { x: bx, y: by, w: 340, h: 64 } };
}

// The results table after the finish.
export function drawResults(ctx, race, mouseX, mouseY) {
  ctx.fillStyle = 'rgba(6, 9, 18, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const player = race.cars[race.playerIndex];
  const pos = race.results.indexOf(player) + 1;
  text(ctx, pos === 1 ? 'YOU WIN THE RAIN!' : `FINISHED ${ordinal(pos)}`, VIEW_W / 2, 120, 52, pos === 1 ? PALETTE.hudAmber : '#f2f5ff', 'center', '800');
  text(ctx, 'Vireo Loop  •  3 laps  •  best lap ' + formatTime(race.bestLap), VIEW_W / 2, 156, 17, PALETTE.hudDim, 'center');
  const x0 = VIEW_W / 2 - 330;
  let y = 210;
  race.results.forEach((car, i) => {
    const isPlayer = car === player;
    ctx.fillStyle = isPlayer ? 'rgba(255, 207, 63, 0.14)' : 'rgba(16, 22, 40, 0.8)';
    ctx.beginPath();
    ctx.roundRect(x0, y, 660, 44, 8);
    ctx.fill();
    text(ctx, ordinal(i + 1), x0 + 18, y + 30, 20, isPlayer ? PALETTE.hudAmber : PALETTE.hudText, 'left', '800');
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(x0 + 92, y + 22, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, car.name, x0 + 112, y + 30, 19, '#f2f5ff', 'left', '700');
    const timeText = car.finishTime ? formatTime(car.finishTime) : `LAP ${Math.min(car.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`;
    text(ctx, timeText, x0 + 660 - 18, y + 30, 19, PALETTE.hudDim, 'right', '700');
    y += 52;
  });
  const bx = VIEW_W / 2 - 170;
  const by = y + 30;
  const hover = mouseX > bx && mouseX < bx + 340 && mouseY > by && mouseY < by + 64;
  ctx.fillStyle = hover ? '#ffd94d' : PALETTE.hudAmber;
  ctx.beginPath();
  ctx.roundRect(bx, by, 340, 64, 12);
  ctx.fill();
  text(ctx, 'RACE AGAIN  (R)', VIEW_W / 2, by + 42, 26, '#141414', 'center', '800');
  return { x: bx, y: by, w: 340, h: 64 };
}

// --- the frame -------------------------------------------------------------
// Draw the whole scene: surroundings, track, skid marks, spray, cars,
// rain, then the HUD or the menu on top. `cam` is { x, y } in world units.
export function drawWorld(ctx, game, cam) {
  ctx.save();
  ctx.translate(VIEW_W / 2 - cam.x, VIEW_H / 2 - cam.y);
  drawSurroundings(ctx);
  drawTrack(ctx);
  game.weather.drawWorld(ctx);
  // Cars, furthest first so the player draws on top in a pack.
  const order = [...game.race.cars].sort((a, b) => {
    const da = (a.x - game.race.cars[game.race.playerIndex].x) ** 2 + (a.y - game.race.cars[game.race.playerIndex].y) ** 2;
    const db = (b.x - game.race.cars[game.race.playerIndex].x) ** 2 + (b.y - game.race.cars[game.race.playerIndex].y) ** 2;
    return db - da;
  });
  for (const car of order) drawCar(ctx, car);
  ctx.restore();
  game.weather.drawRain(ctx);
}
