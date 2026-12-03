# Senja Grand Prix — sunset coastal racing

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/rrzoro2201-png/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/rrzoro2201-png/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

Entry for the make.fun bounty [Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000).

Senja Grand Prix is a pseudo-3D arcade racer on a sunset coastal circuit: a start straight with grandstands and a gantry, Beach Bend along the glittering sea, Lighthouse Left, a pine-covered Hill Climb, the Senja Esses and the tight Harbour Hairpin. Three laps against seven AI rivals who brake for corners, fight for lanes and rubber-band so the field stays close. Brake early for the hairpin — the sand and grass are slow, handbrake drifts leave skid marks, and contact with a rival costs speed. The HUD shows lap, live position, speed in km/h, race and best-lap times and a minimap; the finish brings a full results table.

Play: serve `game/` with any static server and open `index.html` in desktop Chrome. Arrow keys or WASD drive, Space is the handbrake, Enter or the START RACE button starts. Sound (engine hum, beeps, crashes) starts on the first interaction.

Hand in locally with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`, which copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`. Screenshot scenes are staged deterministically with `?shot=start|race|overtake|finish&seed=1` (see `shots.json`).
