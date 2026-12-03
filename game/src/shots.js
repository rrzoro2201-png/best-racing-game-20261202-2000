// Screenshot scenes behind ?shot=start|race|overtake|finish. Each stages the real race state
// (grid, mid-race curve, a pass on the hill, the run to the line) and settles it with a few
// fixed physics steps, so the frame is what the game really renders and the same seed always
// gives the same frame.

import { RACE } from './config.js';
import { PHASE_COUNTDOWN, PHASE_RACE, createRace, standings, stepRace } from './physics.js';
import { wrapZ } from './track.js';

const DT = 1 / 60;

/** First segment index of a named zone, plus an offset into it. */
function zoneAt(track, zone, offset) {
  const i = track.segments.findIndex((s) => s.zone === zone);
  return ((i + offset) % track.segments.length) * 200;
}

/** Place a rival at a z/offset with a distance that puts it where the scene wants it ranked. */
function placeRival(state, track, index, dz, offset, distance, speed) {
  const rival = state.rivals[index];
  rival.z = wrapZ(track, state.player.z + dz);
  rival.prevZ = rival.z;
  rival.offset = offset;
  rival.laneTarget = offset;
  rival.distance = distance;
  rival.speed = speed;
  rival.lap = state.player.lap;
  rival.started = true;
}

/** Settle a staged scene with a few real physics steps under a scripted input. */
function settle(state, track, steps, input) {
  for (let i = 0; i < steps; i += 1) stepRace(state, track, DT, input);
  state.events.length = 0;
  state.player.position = standings(state).findIndex((r) => r.gridIndex === 0) + 1;
}

/**
 * Stage the named scene and return the race state to render. Unknown names fall back to start.
 */
export function stageShot(name, track, seed = 1) {
  const state = createRace(track, seed);
  const p = state.player;

  if (name === 'race') {
    state.phase = PHASE_RACE;
    p.z = zoneAt(track, 'Beach Bend', 16);
    p.x = 0.22;
    p.speed = 10400;
    p.lap = 2;
    p.started = true;
    p.distance = 52000;
    state.raceTime = 26.8;
    p.lapStart = 15.9;
    p.bestLap = 12.406;
    p.lastLap = 12.812;
    placeRival(state, track, 0, 2700, -0.35, 53500, 10200);
    placeRival(state, track, 1, 1500, 0.3, 52800, 10000);
    placeRival(state, track, 2, 900, 0.62, 51600, 9400);
    placeRival(state, track, 3, -1400, -0.5, 50200, 9800);
    placeRival(state, track, 4, -3200, 0.2, 48900, 9600);
    placeRival(state, track, 5, -5200, -0.2, 47600, 9300);
    placeRival(state, track, 6, -7600, 0.4, 46300, 9100);
    settle(state, track, 24, { steer: 0.35, throttle: true, brake: false, handbrake: false });
    return state;
  }

  if (name === 'overtake') {
    state.phase = PHASE_RACE;
    p.z = zoneAt(track, 'Hill Climb', 6);
    p.x = -0.05;
    p.speed = 9900;
    p.lap = 3;
    p.started = true;
    p.distance = 104000;
    state.raceTime = 38.2;
    p.lapStart = 27.0;
    p.bestLap = 12.406;
    p.lastLap = 12.406;
    placeRival(state, track, 0, 5400, -0.3, 105600, 10100);
    placeRival(state, track, 1, 700, 0.38, 103700, 9500);
    placeRival(state, track, 2, 2500, -0.55, 102900, 9600);
    placeRival(state, track, 3, -1800, 0.3, 101800, 9500);
    placeRival(state, track, 4, -3900, -0.4, 100700, 9300);
    placeRival(state, track, 5, -6100, 0.1, 99600, 9000);
    placeRival(state, track, 6, -8800, -0.1, 98500, 8800);
    settle(state, track, 6, { steer: -0.2, throttle: true, brake: false, handbrake: false });
    state.banner = { text: 'P2!', until: state.raceTime + 2 };
    return state;
  }

  if (name === 'finish') {
    state.phase = PHASE_RACE;
    p.z = wrapZ(track, track.startZ - 1050);
    p.x = 0.05;
    p.speed = 11400;
    p.lap = RACE.laps;
    p.started = true;
    p.distance = 156400;
    state.raceTime = 40.6;
    p.lapStart = 28.3;
    p.bestLap = 12.406;
    p.lastLap = 12.406;
    placeRival(state, track, 0, -2400, -0.4, 155100, 10300);
    placeRival(state, track, 1, -4300, 0.35, 154000, 10000);
    placeRival(state, track, 2, -6600, -0.15, 152900, 9800);
    placeRival(state, track, 3, -9200, 0.5, 151800, 9500);
    placeRival(state, track, 4, -12400, -0.5, 150700, 9300);
    placeRival(state, track, 5, -15800, 0.15, 149600, 9000);
    placeRival(state, track, 6, -19600, -0.3, 148500, 8800);
    state.banner = { text: 'FINISH!', until: state.raceTime + 3 };
    settle(state, track, 6, { steer: 0, throttle: true, brake: false, handbrake: false });
    return state;
  }

  // start: the grid under the gantry, two red lights lit, rivals ahead.
  state.phase = PHASE_COUNTDOWN;
  state.countdown = 1.6;
  return state;
}
