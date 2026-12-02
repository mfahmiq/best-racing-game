# Rainline GP — Usage

A night street-circuit racer in the rain, built for the make.fun
best-racing-game bounty (`best-racing-game-20261202-2000`).

## Play it

Open `game/index.html` in a desktop browser — no build step, no network,
no install. Or serve it locally:

```sh
node serve.ts
# then open http://localhost:8080
```

## Controls

| Input | Action |
| --- | --- |
| Arrow keys / WASD | Drive: up accelerates, down brakes/reverses, left/right steer |
| Mouse | Title, car select and results buttons |
| Enter | Start / continue |
| R | Reset onto the track (while racing) or race again (results) |
| Esc | Back to the title |
| M | Mute / unmute |

## The race

- 3 laps of the Vireo Loop, a fictional night street circuit, against
  5 AI rivals (6 cars on the grid).
- Lap counter, position, speed in km/h, lap times, best lap and race
  time on the HUD; minimap bottom-right.
- Countdown start: three red lights, then green.
- Rain gets heavier every lap (drizzle → rain → storm) and grip falls
  with it. Puddles on the racing line steal grip; grass slows you down.
- Drift by steering hard at speed: skid marks and spray show it, and
  sliding scrubs speed, so drifting is a choice, not a free win.
- Laps only count after every checkpoint gate is crossed in order.
  Cross the checkered line after lap 3 for the results table.

## The cars

- **Vireo S** — balanced, forgiving in the wet (top speed 202 km/h).
- **Kestrel R** — fastest on the straight, slides if you brake late
  (top speed 230 km/h).
- **Bulwark GT** — most grip, slowest on the straight, fastest out of
  corners (top speed 180 km/h).

## Screenshots

The four screenshots in `screenshots/` are real renders of the game's
own code in headless Chromium. Each `?shot=` URL rebuilds one exact
moment (see `game/src/shots.js`):

- `1-cover.jpg` — the pack racing through a sweeper, lap 2.
- `2-start.jpg` — the grid under the countdown lights.
- `3-drift.jpg` — drifting through the S-curves with skid marks.
- `4-finish.jpg` — the results table after the win.

## Hand it in (for the entry program)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory
and writes `dossier.json` with the kit's vendored library. It runs
twice with identical bytes.
