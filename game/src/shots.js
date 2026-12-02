// Rainline GP — screenshot staging. A ?shot= URL rebuilds one exact
// moment of the game (fixed seed, fixed grid, fixed lap) so the
// screenshots are real renders of the game's own code, not composites:
// ?shot=cover, start, drift, finish.
//
// Staging only sets the race state and car positions through the game's
// own objects; the pixels come from the same render path a player sees.

import { TOTAL_LAPS, RAIN_BY_LAP, TRACK_SAMPLES } from './config.js';
import { TRACK, pointAt } from './track.js';

const SHOT_SEED = 20261203;

function placeCar(car, index, lateral) {
  const spot = pointAt(index, lateral);
  car.x = spot.x;
  car.y = spot.y;
  car.angle = spot.angle;
  car.sample = ((index % TRACK_SAMPLES) + TRACK_SAMPLES) % TRACK_SAMPLES;
  car.vx = Math.cos(spot.angle) * 320;
  car.vy = Math.sin(spot.angle) * 320;
  car.speed = 320;
}

function seedSkids(game, index, count) {
  // A trail of skid marks through the corner behind the player.
  for (let i = 0; i < count; i++) {
    const a = pointAt(index - i * 3, -14 + (i % 3) * 6);
    const b = pointAt(index - i * 3 - 2, -14 + (i % 3) * 6);
    game.weather.addSkid(a.x, a.y, b.x, b.y);
  }
}

export function stageShot(game, name) {
  const { race, weather } = game;
  weather.setIntensity(0.8);

  if (name === 'start') {
    // The grid under the lights: all six cars lined up, two red lamps lit.
    race.state = 'countdown';
    race.countdownT = 1.2;
    race.countdownLights = 2;
    race.raceTime = 0;
    return;
  }

  if (name === 'drift') {
    // Lap 2, mid-pack, the player drifting through the hairpin with skid
    // marks behind and rivals closing in.
    race.state = 'racing';
    race.raceTime = 87.412;
    race.rainLevel = 1;
    weather.setIntensity(RAIN_BY_LAP[1]);
    const player = race.cars[race.playerIndex];
    player.lap = 2;
    player.gate = 4;
    player.lapStartTime = 41.2;
    race.lapTimes = [46.212];
    race.bestLap = 46.212;
    player.lastLapTime = 46.212;
    placeCar(player, 300, -8);
    player.speed = 430;
    player.drifting = true;
    player.lateral = 120;
    seedSkids(game, 300, 44);
    weather.addSpray(player.x, player.y, player.angle, 18, 1.2);
    race.cars.forEach((car, i) => {
      if (car === player) return;
      placeCar(car, 286 + i * 9, (i % 2 === 0 ? -1 : 1) * 22);
      car.lap = 2;
      car.gate = 4;
    });
    return;
  }

  if (name === 'finish') {
    // The results table: the player has just won, best lap on the board.
    race.state = 'finished';
    race.raceTime = 138.914;
    race.rainLevel = 2;
    weather.setIntensity(RAIN_BY_LAP[2]);
    race.bestLap = 44.918;
    race.lapTimes = [46.212, 45.301, 44.918];
    const order = [...race.cars].sort((a, b) => b.def.skill - a.def.skill);
    race.results = [];
    order.forEach((car, i) => {
      car.finished = true;
      car.lap = TOTAL_LAPS + 1;
      car.finishTime = 138.914 + i * 2.317;
      race.results.push(car);
    });
    // Player first, whatever the skill sort said.
    const player = race.cars[race.playerIndex];
    race.results.sort((a, b) => (a === player ? -1 : b === player ? 1 : a.finishTime - b.finishTime));
    player.finishTime = 138.914;
    return;
  }

  // Default (cover): lap 2, the pack bunched through the S-curves at
  // speed, rain falling, the player in the middle of it.
  race.state = 'racing';
  race.raceTime = 64.205;
  race.rainLevel = 1;
  weather.setIntensity(RAIN_BY_LAP[1]);
  const player = race.cars[race.playerIndex];
  player.lap = 2;
  player.gate = 3;
  player.lapStartTime = 18.0;
  race.lapTimes = [46.212];
  race.bestLap = 46.212;
  player.lastLapTime = 46.212;
  placeCar(player, 470, 6);
  player.speed = 520;
  race.cars.forEach((car, i) => {
    if (car === player) return;
    placeCar(car, 448 + i * 11, (i % 2 === 0 ? -1 : 1) * 26);
    car.lap = 2;
    car.gate = 3;
  });
}
