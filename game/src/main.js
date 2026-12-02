// Rainline GP — boot and game loop.
//
// The loop runs on requestAnimationFrame with a fixed 1/120 s physics
// step. The camera follows the player car. Menus are mouse-driven; the
// race is keyboard-driven. A ?shot= query stages one exact moment for
// screenshots (see shots.js); without it, the game opens on the title
// screen like any player would see it.

import { VIEW_W, VIEW_H, PLAYER_CARS, RIVALS, RAIN_BY_LAP } from './config.js';
import { TRACK, pointAt } from './track.js';
import { makeRace } from './race.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { makeWeather } from './weather.js';
import {
  drawWorld, drawHUD, drawCountdown, drawGoFlash,
  drawTitle, drawCarSelect, drawResults,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  race: makeRace(),
  input: makeInput(),
  audio: makeAudio(),
  weather: makeWeather(20261203),
  cam: { x: 1200, y: 1000 },
  selectedCar: 0,
  goFlash: 0,
  lastBeep: 0,
  shotMode: false,
  running: true,
};
game.input.attach(canvas);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) game.shotMode = true;

// --- menu helpers ----------------------------------------------------------
let titleButton = null;
let selectLayout = null;
let resultsButton = null;

function clickInside(click, rect) {
  return click && rect
    && click.x >= rect.x && click.x <= rect.x + rect.w
    && click.y >= rect.y && click.y <= rect.y + rect.h;
}

function startRace() {
  game.race.chooseCar(PLAYER_CARS[game.selectedCar], RIVALS);
  game.race.startCountdown();
  game.audio.unlock();
  game.lastBeep = 0;
  game.goFlash = 0;
}

function toTitle() {
  game.race.state = 'title';
  game.audio.idle();
}

// --- per-frame update ------------------------------------------------------
function update(dt) {
  const race = game.race;
  const input = game.input;

  if (input.pressed('KeyM')) {
    // Mute toggles on the key-down edge: track it via a one-shot flag.
    if (!game.mutePressed) {
      game.audio.toggleMute();
      game.mutePressed = true;
    }
  } else {
    game.mutePressed = false;
  }

  if (race.state === 'title') {
    const click = input.takeClick();
    if (clickInside(click, titleButton) || input.pressed('Enter')) {
      race.state = 'select';
    }
    if (click) game.audio.unlock();
    return;
  }

  if (race.state === 'select') {
    const click = input.takeClick();
    if (click && selectLayout) {
      for (const card of selectLayout.cards) {
        if (clickInside(click, card)) game.selectedCar = card.index;
      }
      if (clickInside(click, selectLayout.go)) startRace();
    }
    if (input.pressed('ArrowLeft') && !game.selectKeyHeld) {
      game.selectedCar = (game.selectedCar + PLAYER_CARS.length - 1) % PLAYER_CARS.length;
      game.selectKeyHeld = true;
    } else if (input.pressed('ArrowRight') && !game.selectKeyHeld) {
      game.selectedCar = (game.selectedCar + 1) % PLAYER_CARS.length;
      game.selectKeyHeld = true;
    } else if (!input.pressed('ArrowLeft') && !input.pressed('ArrowRight')) {
      game.selectKeyHeld = false;
    }
    if (input.pressed('Enter')) startRace();
    if (input.pressed('Escape')) race.state = 'title';
    return;
  }

  if (race.state === 'countdown') {
    // Countdown beeps: one per lamp, a higher one for green.
    const lamp = Math.min(3, Math.floor(race.countdownT / 0.7) + 1);
    if (lamp > game.lastBeep) {
      game.audio.beep(false);
      game.lastBeep = lamp;
    }
    const prev = race.state;
    race.update({ steer: 0, throttle: 0, brake: 0 }, dt);
    if (prev === 'countdown' && race.state === 'racing') {
      game.audio.beep(true);
      game.goFlash = 0.9;
    }
    return;
  }

  if (race.state === 'racing') {
    if (input.pressed('KeyR')) {
      race.resetPlayer();
    }
    if (input.pressed('Escape')) {
      toTitle();
      return;
    }
    const driving = {
      steer: input.steer,
      throttle: input.throttle,
      brake: input.brake,
    };
    race.update(driving, dt);
    const player = race.cars[race.playerIndex];
    game.audio.update(player.speed, player.drifting ? 1 : 0, race.rainIntensity());
    if (game.goFlash > 0) game.goFlash -= dt;
    if (race.state === 'finished') {
      game.audio.fanfare();
      game.audio.idle();
    }
    return;
  }

  if (race.state === 'finished') {
    const click = input.takeClick();
    if (clickInside(click, resultsButton) || input.pressed('KeyR') || input.pressed('Enter')) {
      startRace();
    }
    if (input.pressed('Escape')) toTitle();
    game.audio.idle();
  }
}

// --- per-frame draw --------------------------------------------------------
function draw() {
  const race = game.race;
  const player = race.cars[race.playerIndex];
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);

  if (race.state === 'title') {
    // Title over a slow pan of the circuit.
    game.cam.x = 1300 + Math.sin(performance.now() / 9000) * 500;
    game.cam.y = 950 + Math.cos(performance.now() / 11000) * 300;
    drawWorld(ctx, game, game.cam);
    titleButton = drawTitle(ctx, game.input.mouseX, game.input.mouseY);
    return;
  }

  if (race.state === 'select') {
    drawWorld(ctx, game, game.cam);
    selectLayout = drawCarSelect(ctx, game.selectedCar, game.input.mouseX, game.input.mouseY);
    return;
  }

  // Follow the player car, clamped to the world.
  if (player) {
    game.cam.x += (player.x - game.cam.x) * 0.12;
    game.cam.y += (player.y - game.cam.y) * 0.12;
  }
  drawWorld(ctx, game, game.cam);

  if (race.state === 'countdown') {
    drawCountdown(ctx, race.countdownLights, false);
    return;
  }
  if (race.state === 'racing' || race.state === 'finished') {
    drawHUD(ctx, race, player, game.cam);
    if (game.goFlash > 0) drawGoFlash(ctx, 0.9 - game.goFlash);
    if (race.state === 'finished') {
      resultsButton = drawResults(ctx, race, game.input.mouseX, game.input.mouseY);
    }
  }
}

// --- skid marks + spray, recorded from the physics state -------------------
function recordEffects(dt) {
  const race = game.race;
  if (race.state !== 'racing') return;
  const player = race.cars[race.playerIndex];
  for (const car of race.cars) {
    if (car.drifting) {
      const back = 14;
      const bx = car.x - Math.cos(car.angle) * back;
      const by = car.y - Math.sin(car.angle) * back;
      const px = -Math.sin(car.angle);
      const py = Math.cos(car.angle);
      game.weather.addSkid(
        bx + px * 8, by + py * 8,
        bx + px * 8 - car.vx * dt, by + py * 8 - car.vy * dt,
      );
      game.weather.addSkid(
        bx - px * 8, by - py * 8,
        bx - px * 8 - car.vx * dt, by - py * 8 - car.vy * dt,
      );
      game.weather.addSpray(bx, by, car.angle, 2, 1.4);
    } else if (Math.abs(car.speed) > 380) {
      // Spray off the tyres at speed in the wet.
      const bx = car.x - Math.cos(car.angle) * 14;
      const by = car.y - Math.sin(car.angle) * 14;
      if (Math.random() < 0.5) game.weather.addSpray(bx, by, car.angle, 1, 1.0);
    }
  }
  void player;
}

// --- the loop ---------------------------------------------------------------
let last = performance.now();
let acc = 0;
const STEP = 1 / 120;

function frame(now) {
  if (!game.running) return;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard < 12) {
    if (!game.shotMode) update(STEP);
    recordEffects(STEP);
    game.weather.update(STEP, game.cam);
    acc -= STEP;
    guard++;
  }
  if (acc > STEP * 12) acc = 0;
  draw();
  requestAnimationFrame(frame);
}

// --- start ------------------------------------------------------------------
if (shotName) {
  // Stage the shot through the game's own objects, then freeze: the
  // render loop still draws, but no input or physics advances the scene.
  game.race.chooseCar(PLAYER_CARS[0], RIVALS);
  stageShot(game, shotName);
  const player = game.race.cars[game.race.playerIndex];
  game.cam.x = player.x;
  game.cam.y = player.y;
  game.weather.update(0.5, game.cam);
  // Keep the rain animated for the screenshot without moving the cars.
  const rainOnly = () => {
    game.weather.update(1 / 60, game.cam);
    draw();
    if (game.shotMode) requestAnimationFrame(rainOnly);
  };
  requestAnimationFrame(rainOnly);
} else {
  requestAnimationFrame(frame);
}

// A handle for play-testing and verification: the live game state, read-only
// in shape (tests drive it through the keyboard, like a player).
window.__rainline = {
  game,
  get state() { return game.race.state; },
  get speedKmh() {
    const p = game.race.cars[game.race.playerIndex];
    return p ? Math.round(Math.abs(p.speed) * 0.36) : 0;
  },
  get lap() {
    const p = game.race.cars[game.race.playerIndex];
    return p ? p.lap : 0;
  },
  get position() { return game.race.playerPosition(); },
};
