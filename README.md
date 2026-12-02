# cinder-loop

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/vivivexa/cinder-loop/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/vivivexa/cinder-loop/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**CINDER LOOP: a racing game** — top-down arcade racing where the whole circuit fits in one frame. Six racers, three laps, three biomes: a desert paperclip with a hairpin and S-chicane, a crescent lagoon sweeper, and snow switchbacks under the aurora. Brake early for the chevrons, drift with the handbrake to charge boost, thread the checkpoint gates in order, and keep the field honest — the AI brakes for corners, overtakes, and rubber-bands so the pack stays close.

Three car classes with distinct silhouettes: the featherweight **Dart** (quick, slippery), the balanced **Mule**, and the heavy **Ox** (slow to launch, fastest at the top end). Win races to unlock the next track and stack championship points (10-8-6-4-2-1) toward the Cinder Cup.

Controls: arrow keys / WASD to drive, SPACE to drift, P pause, R restart, M mute, ENTER to confirm. On-screen pedals work with mouse and touch. Sound is synthesized live with WebAudio — no audio files, no network requests, one static page.

## Run it

```sh
node serve.ts --port 8091
```

Then open http://localhost:8091 in a browser. To produce the submission dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged deterministically with `?shot=cover|start|select|results&seed=7` (see `shots.json`).

---
Built for [make.fun](https://make.fun/c/best-racing-game-20261202-2000) by vivivexa.
