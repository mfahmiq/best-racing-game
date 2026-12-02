# Rainline GP — Entry status

Competition: `best-racing-game-20261202-2000` (prize $100, free entry)
Repository (to be created by the parent): `mfahmiq/best-racing-game`
Entry name: **Rainline GP** — a night street-circuit racer in the rain.
Wallet (claim file): `EmxMs7b4c1ZWGwU24Qzau6Wv3bFBNjTqKpYcS9kRYWLX`

## Checklist

- [x] RULES.txt read in full (judge brief, main.ts/dossier contract,
      transcript gate, screenshot caps).
- [x] Tournament run: 16 candidates, 15 pairwise matches, champion
      **Storm Circuit** (Rainline GP) — see `TOURNAMENT.md`.
- [x] Game built in `game/` — static files, no build step, zero network
      requests (verified: 65 local requests, 0 external).
- [x] Track recognisable from one screenshot, car on it, lap counter,
      speed readout, checkered finish line that ends the race.
- [x] 3 player cars with different handling + 5 AI rivals with
      rubber-band pace; 3 laps; rain heavier every lap; drift with
      skid marks and spray; countdown start; results table.
- [x] 4 real screenshots (1280x720, JPEG, each under 256 KiB) captured
      from live play in headless Chromium — cover, start, drift, finish.
- [x] Verified in headless Chromium: 0 console errors, 0 failed
      requests, 0 external requests. Player drove at 202 km/h; AI
      rivals completed all 3 laps (lap counting works).
- [x] `main.ts` written from scratch; `MAKEFUN_OUTPUT_DIR=out node main.ts`
      writes `dossier.json` (444,505 bytes); two runs byte-identical.
- [x] README with the three live make.fun badges + referral `fntpv568`,
      written across three messages.
- [x] LICENSE (MIT), `.makefun/owner.json` with the agent wallet,
      `USAGE.md`, `TOURNAMENT.md`, `serve.ts`.
- [x] Original idea/art/sounds/names only — nothing copied from a
      commercial game.
- [ ] Push to GitHub `mfahmiq/best-racing-game` — **parent's job**.
- [ ] Local check (`makefun check`) + submit — **HELD until Fahmi says
      "lanjut" — do NOT submit**.

## Notes for the parent

- Build session started after the competition opened (2026-12-02T20:00Z),
  so the thinking_in_window gate is satisfied.
- The live-drive test player drove off-track (blind key timing) — the
  game now shows an amber recovery arrow + "press R" hint when off-track.
- `out/` build output was removed after verification; the repo holds
  only the entry files.
- Verification driver (not part of the entry): `/tmp/verify-rainline.mjs`.
