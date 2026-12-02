// Rainline GP — the car: arcade physics with a drift model.
//
// A car has a heading and a velocity vector. The velocity is split into a
// forward part (along the heading) and a lateral part (sideways). Grip
// kills the lateral part quickly — except when the driver steers hard at
// speed, when the rear breaks loose and the car drifts: lateral velocity
// survives, skid marks appear, and the car slides wide. That is the whole
// handling model, and it is why braking early into a corner is faster
// than sliding through it.

import {
  KMH_PER_PX, OFFTRACK_GRIP, OFFTRACK_TOP, PUDDLE_GRIP,
} from './config.js';
import { nearestSample, inPuddle, pointAt } from './track.js';

export function makeCar(def, x, y, angle) {
  return {
    def,
    name: def.name ?? 'Car',
    x,
    y,
    angle,
    vx: 0,
    vy: 0,
    speed: 0, // forward speed, px/s
    lateral: 0, // sideways speed, px/s
    steer: 0, // -1..1, smoothed
    throttle: 0,
    brake: 0,
    drifting: false,
    offTrack: false,
    inPuddleNow: false,
    sample: 0, // nearest track sample
    sampleDist: 0, // distance from the centreline
    distance: 0, // metres of track covered this race
    finished: false,
    finishTime: 0,
    lapStartTime: 0,
    skidAccum: 0,
  };
}

// One physics step. `input` is { steer: -1..1, throttle: 0..1, brake: 0..1 }.
// `surface` carries the rain grip for this lap. Returns nothing; the car
// is mutated in place.
export function stepCar(car, input, dt, surface) {
  const def = car.def;

  // Smooth the steering so the car feels weighty, not twitchy.
  const steerTarget = Math.max(-1, Math.min(1, input.steer));
  car.steer += (steerTarget - car.steer) * Math.min(1, dt * 9);
  car.throttle = input.throttle;
  car.brake = input.brake;

  // Where am I on the track?
  const near = nearestSample(car.x, car.y, car.sample);
  car.sample = near.index;
  car.sampleDist = near.dist;
  car.offTrack = near.dist > 64;
  car.inPuddleNow = inPuddle(car.x, car.y);

  // Surface grip: rain, puddles and grass each take some away.
  let grip = def.grip * surface;
  if (car.inPuddleNow) grip *= PUDDLE_GRIP;
  if (car.offTrack) grip *= OFFTRACK_GRIP;

  // Split velocity into forward and lateral parts, relative to the heading.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const px = -fy;
  const py = fx;
  let vForward = car.vx * fx + car.vy * fy;
  let vLateral = car.vx * px + car.vy * py;

  // Engine and brakes work along the heading.
  const topSpeed = def.topSpeed * (car.offTrack ? OFFTRACK_TOP : 1);
  if (input.throttle > 0 && vForward < topSpeed) {
    vForward += def.accel * input.throttle * dt * (1 - (vForward / topSpeed) * 0.55);
  }
  if (input.brake > 0) {
    vForward -= (vForward > 0 ? 620 : 260) * input.brake * dt;
  }
  if (input.throttle <= 0 && input.brake <= 0) {
    vForward -= vForward * 0.25 * dt; // coasting drag
  }
  vForward -= vForward * 0.06 * dt; // rolling drag
  if (vForward < -140) vForward = -140; // reverse is slow
  if (Math.abs(vForward) < 4 && input.throttle <= 0 && input.brake <= 0) vForward = 0;

  // Steering: the car turns in proportion to speed, less at very high speed.
  const speedFactor = Math.min(1, Math.abs(vForward) / 260);
  const steerRate = 2.5 * speedFactor * (vForward < 0 ? -1 : 1);
  car.angle += car.steer * steerRate * dt;

  // Drift: steering hard at speed loosens the rear. Lateral velocity then
  // decays slowly, so the car slides — and sliding scrubs speed.
  const hardSteer = Math.abs(car.steer) > 0.72 && Math.abs(vForward) > 300;
  const lateralDecay = hardSteer ? 1.15 : 5.2 * grip;
  vLateral *= Math.exp(-lateralDecay * dt);
  // Steering shoves the car sideways a little: that is what starts a drift.
  vLateral += car.steer * Math.abs(vForward) * 0.55 * dt * (hardSteer ? 1.6 : 1);
  if (hardSteer) vForward -= Math.abs(vLateral) * 0.22 * dt;

  car.drifting = hardSteer && Math.abs(vLateral) > 55;
  car.speed = vForward;
  car.lateral = vLateral;

  // Recompose the velocity vector from the new heading.
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const npx = -nfy;
  const npy = nfx;
  car.vx = nfx * vForward + npx * vLateral;
  car.vy = nfy * vForward + npy * vLateral;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.distance += Math.abs(vForward) * dt;
}

export function kmh(car) {
  return Math.round(Math.abs(car.speed) * KMH_PER_PX);
}

// Push the car back onto the track at its nearest sample, facing along it.
// Used after a spin-out or a bad off-track excursion.
export function resetToTrack(car) {
  const spot = pointAt(car.sample, 0);
  car.x = spot.x;
  car.y = spot.y;
  car.angle = spot.angle;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.lateral = 0;
}
