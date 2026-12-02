// Rainline GP — the race: state machine, lap counting, timing and the
// results table.
//
// States: title -> select -> countdown -> racing -> finished. Laps are
// validated by checkpoints: a car must cross every gate in order before
// the start/finish line counts. Positions come from total progress
// (lap * track length + sample), so a car a lap down still ranks behind
// one on the lead lap. Wrong-way driving is detected from progress going
// backwards and shown on the HUD.

import {
  TOTAL_LAPS, FIELD_SIZE, RAIN_BY_LAP, TRACK_SAMPLES,
} from './config.js';
import {
  TRACK, TRACK_LENGTH, GATE_INDICES, pointAt,
} from './track.js';
import { makeCar, stepCar, resetToTrack } from './car.js';
import { driveAI } from './ai.js';

export function makeRace() {
  const race = {
    state: 'title',
    cars: [],
    playerIndex: 0,
    playerCarDef: null,
    countdownT: 0,
    countdownLights: 0,
    raceTime: 0,
    rainLevel: 0,
    results: [],
    wrongWay: false,
    message: '',
    messageT: 0,
    lapTimes: [],
    bestLap: 0,
    startedAt: 0,
  };

  // Place the whole field on the grid behind the start line, two by two,
  // facing along the track.
  function gridCars(playerDef, rivals) {
    race.cars = [];
    const defs = [playerDef];
    for (let i = 0; i < FIELD_SIZE - 1; i++) defs.push(rivals[i]);
    defs.forEach((def, i) => {
      const row = Math.floor(i / 2);
      const col = i % 2;
      const back = 26 + row * 44;
      const lateral = col === 0 ? -26 : 26;
      const index = (TRACK_SAMPLES - Math.round(back / (TRACK_LENGTH / TRACK_SAMPLES))) % TRACK_SAMPLES;
      const spot = pointAt(index, lateral);
      const car = makeCar(def, spot.x, spot.y, spot.angle);
      car.sample = index;
      car.gridSlot = i;
      car.gate = 0;
      car.lap = 1;
      car.progress = 0;
      car.totalProgress = 0;
      car.lastLapTime = 0;
      car.lapTimes = [];
      race.cars.push(car);
    });
    race.playerIndex = 0;
  }

  race.chooseCar = (def, rivals) => {
    race.playerCarDef = def;
    gridCars(def, rivals);
  };

  race.startCountdown = () => {
    race.state = 'countdown';
    race.countdownT = 0;
    race.countdownLights = 0;
    race.raceTime = 0;
    race.results = [];
    race.lapTimes = [];
    race.bestLap = 0;
    race.wrongWay = false;
  };

  // Progress of one car in samples, counting laps: lap 1 starts at the
  // line, so progress = (lap - 1) * samples + sample index.
  function totalProgress(car) {
    return (car.lap - 1) * TRACK_SAMPLES + car.sample;
  }

  // Cross a checkpoint gate? Gates must be crossed in order (1..7); the
  // line itself is gate 0 and only counts a lap after every other gate.
  function checkGates(car, prevSample) {
    const wrapped = prevSample > TRACK_SAMPLES - 40 && car.sample < 40;
    if (car.gate >= GATE_INDICES.length) {
      // Every gate crossed: crossing the line completes the lap.
      if (wrapped) finishLap(car);
      return;
    }
    const nextGate = GATE_INDICES[car.gate];
    if (prevSample < nextGate && car.sample >= nextGate) {
      car.gate += 1;
    }
  }

  function finishLap(car) {
    const now = race.raceTime;
    const lapTime = now - (car.lapStartTime || 0);
    car.lapTimes.push(lapTime);
    car.lastLapTime = lapTime;
    car.lap += 1;
    car.gate = 1; // gate 0 (the line) is already behind us
    car.lapStartTime = now;
    if (car === race.cars[race.playerIndex]) {
      race.lapTimes.push(lapTime);
      if (!race.bestLap || lapTime < race.bestLap) race.bestLap = lapTime;
      race.rainLevel = Math.min(RAIN_BY_LAP.length - 1, car.lap - 1);
      if (car.lap > TOTAL_LAPS) {
        finishRace(car);
      } else {
        race.message = `LAP ${car.lap} — RAIN GETTING HEAVIER`;
        race.messageT = 2.2;
      }
    } else if (car.lap > TOTAL_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = now;
      race.results.push(car);
    }
  }

  function finishRace(playerCar) {
    playerCar.finished = true;
    playerCar.finishTime = race.raceTime;
    race.state = 'finished';
    race.results.push(playerCar);
    // Rank the rest by progress: whoever is furthest along is next.
    const rest = race.cars
      .filter((c) => c !== playerCar && !race.results.includes(c))
      .sort((a, b) => totalProgress(b) - totalProgress(a));
    for (const c of rest) {
      if (!c.finished) {
        c.finished = true;
        c.finishTime = race.raceTime + 3 + Math.random() * 14;
      }
      race.results.push(c);
    }
  }

  // Positions, best first, by total progress.
  race.positions = () => [...race.cars]
    .sort((a, b) => totalProgress(b) - totalProgress(a));

  race.playerPosition = () => race.positions().indexOf(race.cars[race.playerIndex]) + 1;

  // Grip factor from the rain: heavier rain, less grip.
  race.surfaceGrip = () => {
    const rain = RAIN_BY_LAP[race.rainLevel] ?? 0.45;
    return 1 - (rain - 0.45) * 0.22;
  };

  race.rainIntensity = () => RAIN_BY_LAP[race.rainLevel] ?? 0.45;

  // One race step. `input` is the player's driving input; `now` is the
  // race clock in seconds (only advances while racing).
  race.update = (input, dt) => {
    if (race.state === 'countdown') {
      race.countdownT += dt;
      const lights = Math.min(3, Math.floor(race.countdownT / 0.7) + 1);
      if (lights !== race.countdownLights) {
        race.countdownLights = lights;
      }
      if (race.countdownT >= 2.1) {
        race.state = 'racing';
        race.raceTime = 0;
        for (const c of race.cars) {
          c.lapStartTime = 0;
          c.gate = 1;
        }
      }
      return 'countdown';
    }
    if (race.state !== 'racing') return race.state;

    race.raceTime += dt;
    if (race.messageT > 0) race.messageT -= dt;

    const grip = race.surfaceGrip();
    const player = race.cars[race.playerIndex];
    const playerProgress = totalProgress(player);

    race.cars.forEach((car) => {
      const prevSample = car.sample;
      if (car === player) {
        stepCar(car, input, dt, grip);
      } else if (!car.finished) {
        const gap = car.sample - player.sample + (car.lap - player.lap) * TRACK_SAMPLES;
        stepCar(car, driveAI(car, gap), dt, grip);
      }
      // Lap gates, only while the race is still on.
      if (!car.finished && car.lap <= TOTAL_LAPS) checkGates(car, prevSample);
      car.totalProgress = totalProgress(car);
    });

    // Wrong way? The player's sample index is falling behind where it was.
    const nowProgress = totalProgress(player);
    const delta = nowProgress - playerProgress;
    race.wrongWay = delta < -2 && Math.abs(player.speed) > 60;
    return 'racing';
  };

  // The player spun out or got stuck: put them back on the asphalt.
  race.resetPlayer = () => {
    const player = race.cars[race.playerIndex];
    resetToTrack(player);
    race.message = 'BACK ON TRACK';
    race.messageT = 1.5;
  };

  return race;
}

export function formatTime(seconds) {
  if (!seconds || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}
