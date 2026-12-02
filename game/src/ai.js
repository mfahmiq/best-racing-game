// Rainline GP — the rivals: five AI drivers that follow the racing line,
// brake for corners, and stay close through rubber-banding.
//
// Each rival aims at a point ahead on the centreline, pushed sideways by
// its own racing line offset. It brakes when the corner ahead is tight
// enough to need it, and its target speed is nudged up when it trails the
// player and down when it leads — so the field stays close for a whole
// race instead of spreading out into a procession.

import { TRACK_SAMPLES } from './config.js';
import { TRACK } from './track.js';

// How far ahead (in samples) a rival looks for its steering target.
function lookAhead(speed) {
  return Math.round(10 + Math.abs(speed || 0) * 0.045);
}

// The speed a corner can be taken at: tight bends ahead mean braking now.
function cornerSpeedAt(index) {
  let worst = 0;
  for (let k = 0; k < 42; k++) {
    const c = Math.abs(TRACK.samples[(index + k) % TRACK_SAMPLES].curvature);
    if (c > worst) worst = c;
  }
  if (worst < 0.03) return 640;
  if (worst < 0.06) return 480;
  if (worst < 0.1) return 360;
  return 260;
}

// Steer towards a target point: +1 is full lock right, -1 full lock left.
function steerToward(car, tx, ty) {
  const desired = Math.atan2(ty - car.y, tx - car.x);
  let diff = desired - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return Math.max(-1, Math.min(1, diff * 2.4));
}

// One AI step: returns the { steer, throttle, brake } input for this rival.
// `gap` is the rival's distance behind the player in track samples
// (negative when ahead): the rubber band.
export function driveAI(car, gap) {
  const S = TRACK.samples;
  const ahead = lookAhead(car.speed);
  const targetIndex = (car.sample + ahead) % TRACK_SAMPLES;
  const s = S[targetIndex];
  const tx = s.x - s.ty * car.def.lateral;
  const ty = s.y + s.tx * car.def.lateral;

  const steer = steerToward(car, tx, ty);

  // Rubber band: trail the player and you get faster; lead and you ease
  // off. Capped so it never looks like cheating, only like a close race.
  const band = Math.max(-0.1, Math.min(0.12, gap * 0.00035));
  const skill = car.def.skill * (1 + band);
  const corner = cornerSpeedAt(car.sample + 18);
  const targetSpeed = Math.min(car.def.topSpeed * skill, corner * skill);

  const input = { steer, throttle: 0, brake: 0 };
  const speed = Math.abs(car.speed);
  if (speed < targetSpeed) input.throttle = 1;
  else if (speed > targetSpeed + 30) input.brake = 0.85;
  else input.throttle = 0.35;

  // If the rival is badly off line (shoved wide, or spun), steer back
  // towards the centreline instead of the lookahead point.
  if (car.sampleDist > 90) {
    const c = S[car.sample];
    input.steer = steerToward(car, c.x, c.y);
    input.throttle = 0.6;
    input.brake = 0;
  }
  return input;
}
