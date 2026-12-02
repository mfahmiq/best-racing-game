[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/mfahmiq/best-racing-game/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/mfahmiq/best-racing-game/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

# Rainline GP

A night street-circuit racer in the rain, built for the [best racing game](https://make.fun/c/best-racing-game-20261202-2000) bounty on make.fun. Six cars, three laps of the Vireo Loop, and rain that gets heavier every lap — so the grip you had on lap 1 is gone by lap 3.

You race a fictional street circuit at night, in the wet. Brake early for the hairpin, drift the S-curves, mind the puddles on the racing line, and keep the field close — five rivals with rubber-band pace are always within a few car lengths. The race is won in the braking zones, not on the straights.

> The rule takes ten seconds to learn: arrows to drive, brake before the corner, not in it. Mastering it takes a hundred laps — because every lap the rain changes the track under you.

## The race at a glance

- **A complete racing game in one screen** — a track you can recognise from the minimap alone, six cars on it, a lap counter, a big speed readout in km/h, position, lap times and a checkered finish line that ends the race and ranks the field.
- **Corners that reward braking early** — the hairpin and the final chicane punish late braking with a slide into the barriers; the S-curves reward a lift, not a stamp.
- **Cars and a track that play differently** — three player cars (top speed vs grip vs acceleration), five rivals with their own pace and racing lines, and rain that steps up every lap, so lap 3 drives nothing like lap 1.
- **A field that stays close** — rubber-band rivals ease off when they lead and push when they trail, so the pack is a race, not a procession.
- **Feel and polish** — a 3-2-1 lights start, drift with skid marks and spray, speed lines at full throttle, puddles that steal grip, headlight cones in the dark, and rain you can see and hear.
- **A signature look** — wet asphalt, red-and-white curbs, amber street lamps, harbour water on one side and lit city blocks on the other. Nothing copied from any commercial racer.
- **Sound, synthesized live** — engine note that follows speed, skid noise, rain hiss, countdown beeps and a finish fanfare, all made with WebAudio. No audio files, no network. M mutes.

## How it was chosen

16 genuinely different racing concepts — a neon grid rush, a harbour drift, a dune dash, an icebreaker, a jungle sprint, a solar-sail regatta, a mountain-pass pseudo-3D, a vintage grand prix, a market kart chaos, this storm circuit, a moon rover rally, a canyon time trial, a rooftop sprint, an alpine snowcross, a graveyard-shift taxi, and a trash-truck grand prix — played a single-elimination pairwise tournament against the brief's criteria in weight order: completeness in screenshots first, then fun and depth, feel, look and originality, and structure. 15 matches; the final was Harbor Drift vs Storm Circuit, and the storm won on depth (rain that changes grip lap by lap), feel (drift plus spray plus headlights plus wet reflections) and look (a rain-soaked night street circuit is the more memorable single screenshot) — borrowing Harbor Drift's drift model on the way. See `TOURNAMENT.md` for every concept and every match.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit http://localhost:8080). No build step, no network — every script and style is a file under `game/`, and every sound is synthesized live.

- **Drive** — Arrow keys / WASD: up accelerates, down brakes (and reverses), left/right steer. Steer hard at speed and the rear breaks loose — you are drifting.
- **Start** — pick a car on the car-select screen, then wait for the lights: three red, then green. Jump the start and you are already behind.
- **Race** — 3 laps of the Vireo Loop against 5 rivals. Lap counter top-left, speed top-right, race time and best lap top-centre, minimap bottom-right. Cross every checkpoint gate in order or the lap does not count.
- **Brake early** — the hairpin and the chicane punish late braking. The fast way through a corner is slow in, fast out.
- **Mind the puddles** — dark patches on the racing line steal grip. So does the grass: off the asphalt you are slow, and an amber arrow points you back to the road. Press R to reset onto the track.
- **Watch the rain** — drizzle on lap 1, rain on lap 2, a storm on lap 3. The grip falls as the rain rises; the racing line moves with it.
- **Finish** — cross the checkered line after lap 3 and the results table ranks all six cars with their times. R races again, Esc goes back to the title.
- **Mute** — M toggles the sound.

## The loop, in one line

Brake early for the hairpin → carry speed through the S-curves → thread the puddles on the straight → do it again, in heavier rain, with five rivals on your bumper.

## The cars

| Car | Top speed | Character |
| --- | --- | --- |
| Vireo S | 202 km/h | Balanced — quick everywhere, forgiving in the wet. |
| Kestrel R | 230 km/h | Fastest on the straight, slides if you brake late. |
| Bulwark GT | 180 km/h | Grips like a limpet — slowest on the straight, fastest out of corners. |

The rivals — Mara Voss, Ilya Sorren, Dario Flint, June Okafor, Petr Halden — each drive their own line at their own pace, in their own colour and silhouette, so you can tell them apart at a glance in the mirrors and on the minimap.

## How it is built

- `game/src/config.js` — the circuit, the cars, the race and the rain: every tunable number in one place.
- `game/src/track.js` — the Vireo Loop: a closed Catmull-Rom spline, lap checkpoints, puddles, and the track's own drawing.
- `game/src/car.js` — arcade physics with a drift model: forward and lateral velocity, grip that fails when you steer hard at speed.
- `game/src/ai.js` — the five rivals: racing line, corner braking, rubber-band pace.
- `game/src/race.js` — the race itself: states, lap counting, timing, results.
- `game/src/render.js` — the world, the cars, the HUD, the minimap and the menus.
- `game/src/weather.js` — rain streaks, spray, splashes and skid marks.
- `game/src/audio.js` — everything you hear, synthesized in WebAudio.
- `game/src/input.js` — keyboard driving and mouse menus.
- `game/src/shots.js` — screenshot staging: `?shot=cover|start|drift|finish` rebuilds one exact moment through the game's own objects.
- `game/src/main.js` — boot and the fixed-step game loop.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's vendored library. Run it with `MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Referral

Built on make.fun — [try it yourself](https://make.fun/?ref=fntpv568) with referral code `fntpv568`.

## License

MIT — see `LICENSE`.
