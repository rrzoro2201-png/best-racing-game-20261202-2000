// Race simulation: player physics (throttle, braking, centrifugal drift, off-road drag,
// handbrake slides), seven AI rivals with corner braking and rubber-banding so the field stays
// close, collisions, lap timing, live positions and the finish.

import { GRID, RACE, ROAD, clamp, makeRng } from './config.js';
import { findSegment, wrapZ } from './track.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_FINISHED = 'finished';

const SEG = ROAD.segmentLength;
const CAR_LENGTH = 320; // world units; overlap under this counts as contact
const CAR_WIDTH = 0.52; // in road half-widths

/** Camera depth from the field of view; the player car sits cameraHeight * depth ahead. */
export function cameraDepth() {
  return 1 / Math.tan(((ROAD.fieldOfView / 2) * Math.PI) / 180);
}

export const PLAYER_Z = ROAD.cameraHeight * cameraDepth();

/** Grid slot for a starting position (1 = pole): two columns staggered behind the line. */
function gridSlot(track, position) {
  const row = Math.floor((position - 1) / 2);
  const col = (position - 1) % 2;
  return {
    z: wrapZ(track, track.startZ - 900 - row * 650),
    x: col === 0 ? -0.45 : 0.45,
  };
}

/** Fresh race state on the grid: player sixth, seven rivals around, countdown armed. */
export function createRace(track, seed = 20261203) {
  const rng = makeRng(seed);
  const playerSlot = gridSlot(track, 6);
  const state = {
    phase: PHASE_TITLE,
    countdown: 3.6,
    raceTime: 0,
    rng,
    events: [],
    particles: [],
    skidMarks: [],
    shake: 0,
    banner: null,
    player: {
      z: playerSlot.z,
      x: playerSlot.x,
      speed: 0,
      lap: 1,
      lapStart: 0,
      lastLap: null,
      bestLap: null,
      distance: 0,
      position: 6,
      finished: false,
      finishTime: null,
      steerVisual: 0,
      offRoad: false,
      drifting: false,
      braking: false,
      prevZ: playerSlot.z,
      started: false, // true once the car first crosses the line and lap 1 timing begins
    },
    rivals: [],
  };
  let slot = 1;
  for (let i = 1; i < GRID.length; i += 1) {
    if (slot === 6) slot += 1;
    const s = gridSlot(track, slot);
    state.rivals.push({
      gridIndex: i,
      z: s.z,
      offset: s.x,
      speed: 0,
      skill: 0.93 + rng() * 0.1,
      lap: 1,
      distance: (6 - slot) * 260,
      laneTarget: s.x,
      laneTimer: rng() * 3,
      finished: false,
      finishTime: null,
      braking: false,
      prevZ: s.z,
      wobble: rng() * Math.PI * 2,
      started: false,
    });
    slot += 1;
  }
  return state;
}

/** True when moving from prevZ to z (wrapped) crosses the start line going forward. */
function crossedLine(track, prevZ, z) {
  const a = wrapZ(track, prevZ - track.startZ);
  const b = wrapZ(track, z - track.startZ);
  return b < a && a - b > track.length / 2;
}

/** How much a curve ahead should slow a car: 1 on straights, down to ~0.55 in the hairpin. */
function cornerFactor(track, z, speedRatio) {
  let worst = 0;
  const base = Math.floor(z / SEG);
  for (let n = 2; n < 16; n += 1) {
    const seg = track.segments[(base + n) % track.segments.length];
    worst = Math.max(worst, Math.abs(seg.curve));
  }
  return clamp(1 - worst * 0.085 * speedRatio, 0.52, 1);
}

/** Emit a race event for sound and banners. */
function emit(state, type, data = {}) {
  state.events.push({ type, ...data });
}

/** Spawn a burst of particles (dust, smoke, sparks) at a world spot. */
function burst(state, z, x, kind, count) {
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      z: z + (state.rng() - 0.5) * 120,
      x: x + (state.rng() - 0.5) * 0.3,
      vx: (state.rng() - 0.5) * 0.7,
      vz: -state.rng() * 500,
      life: 0.5 + state.rng() * 0.7,
      age: 0,
      kind,
      size: 0.5 + state.rng(),
    });
  }
  if (state.particles.length > 260) state.particles.splice(0, state.particles.length - 260);
}

/** One rival's driving: chase its corner-aware target speed, wander lanes, avoid the car ahead. */
function stepRival(state, track, rival, dt) {
  if (rival.finished) {
    rival.speed = Math.max(0, rival.speed - 3000 * dt);
    rival.z = wrapZ(track, rival.z + rival.speed * dt);
    return;
  }
  const player = state.player;
  const gap = player.distance - rival.distance;
  const rubber = clamp(1 + gap * 0.000005, 0.93, 1.08);
  const corner = cornerFactor(track, rival.z, rival.speed / RACE.maxSpeed);
  let target = RACE.maxSpeed * rival.skill * corner * rubber;

  // Traffic: match speed and pull out when closing on a car ahead.
  for (const other of state.rivals) {
    if (other === rival) continue;
    const dz = wrapZ(track, other.z - rival.z);
    if (dz > 0 && dz < 700 && Math.abs(other.offset - rival.offset) < CAR_WIDTH) {
      target = Math.min(target, other.speed * 1.02);
      rival.laneTarget = clamp(other.offset + (rival.offset >= other.offset ? 0.75 : -0.75), -0.8, 0.8);
    }
  }
  const dzPlayer = wrapZ(track, player.z - rival.z);
  if (dzPlayer > 0 && dzPlayer < 650 && Math.abs(player.x - rival.offset) < CAR_WIDTH) {
    target = Math.min(target, player.speed * 1.03);
    rival.laneTarget = clamp(player.x + (rival.offset >= player.x ? 0.8 : -0.8), -0.8, 0.8);
  }

  rival.braking = target < rival.speed - 400;
  const rate = rival.braking ? 7000 : 2200;
  rival.speed += clamp(target - rival.speed, -rate * dt, rate * dt);
  rival.speed = clamp(rival.speed, 0, RACE.maxSpeed * 1.05);

  rival.laneTimer -= dt;
  if (rival.laneTimer <= 0) {
    rival.laneTimer = 2 + state.rng() * 3;
    rival.laneTarget = (state.rng() - 0.5) * 1.3;
  }
  rival.wobble += dt * 2;
  const wanted = rival.laneTarget + Math.sin(rival.wobble) * 0.05;
  rival.offset += clamp(wanted - rival.offset, -0.55 * dt, 0.55 * dt);

  rival.prevZ = rival.z;
  rival.z = wrapZ(track, rival.z + rival.speed * dt);
  rival.distance += rival.speed * dt;
  if (crossedLine(track, rival.prevZ, rival.z)) {
    if (!rival.started) {
      rival.started = true;
    } else if (rival.lap >= RACE.laps) {
      rival.finished = true;
      rival.finishTime = state.raceTime;
    } else {
      rival.lap += 1;
    }
  }
}

/** Player driving: throttle and brake, steering against the curve's outward push, slides. */
function stepPlayer(state, track, dt, input) {
  const p = state.player;
  const seg = findSegment(track, p.z);
  const speedRatio = p.speed / RACE.maxSpeed;
  p.braking = input.brake && p.speed > 60;

  if (input.throttle) p.speed += RACE.accel * dt * (1 - speedRatio * 0.55);
  else p.speed += RACE.decel * dt;
  if (input.brake) p.speed += RACE.braking * dt;
  p.drifting = input.handbrake && p.speed > 3800;
  if (input.handbrake) p.speed += RACE.handbrakeDecel * dt;

  const steerPower = RACE.steerRate * (0.35 + speedRatio * 0.85) * (p.drifting ? 1.7 : 1);
  p.x += input.steer * steerPower * dt;
  p.x -= seg.curve * speedRatio * RACE.centrifugal * dt * (p.drifting ? 0.4 : 1);
  p.steerVisual += (input.steer - p.steerVisual) * Math.min(1, dt * 9);

  p.offRoad = Math.abs(p.x) > 1;
  if (p.offRoad && p.speed > RACE.offRoadLimit) {
    p.speed += RACE.offRoadDecel * dt;
    state.shake = Math.max(state.shake, 0.35);
    if (state.rng() < 0.6) burst(state, p.z, p.x, 'dust', 2);
  }
  if (p.drifting) {
    burst(state, p.z - 60, p.x, 'smoke', 2);
    state.skidMarks.push({ z: p.z, x: p.x - 0.18 }, { z: p.z, x: p.x + 0.18 });
    if (state.skidMarks.length > 240) state.skidMarks.splice(0, state.skidMarks.length - 240);
  }
  p.x = clamp(p.x, -2.3, 2.3);
  p.speed = clamp(p.speed, 0, RACE.maxSpeed);

  p.prevZ = p.z;
  p.z = wrapZ(track, p.z + p.speed * dt);
  p.distance += p.speed * dt;

  if (!p.finished && crossedLine(track, p.prevZ, p.z)) {
    const lapTime = state.raceTime - p.lapStart;
    if (!p.started) {
      // First crossing after the grid only starts lap 1 timing; it completes nothing.
      p.started = true;
      p.lapStart = state.raceTime;
    } else if (p.lap >= RACE.laps) {
      p.finished = true;
      p.finishTime = state.raceTime;
      p.lastLap = lapTime;
      if (p.bestLap === null || lapTime < p.bestLap) p.bestLap = lapTime;
      state.phase = PHASE_FINISHED;
      emit(state, 'finish');
    } else {
      p.lastLap = lapTime;
      if (p.bestLap === null || lapTime < p.bestLap) p.bestLap = lapTime;
      p.lap += 1;
      p.lapStart = state.raceTime;
      emit(state, 'lap', { lap: p.lap, lapTime });
      state.banner = { text: p.lap === RACE.laps ? 'FINAL LAP!' : `LAP ${p.lap}`, until: state.raceTime + 2.2 };
    }
  }
}

/** Contact between the player and rivals: speed swap, a shove sideways, sparks and a thud. */
function stepCollisions(state, track) {
  const p = state.player;
  for (const rival of state.rivals) {
    const dz = wrapZ(track, rival.z - p.z);
    const near = dz < CAR_LENGTH || dz > track.length - CAR_LENGTH;
    if (!near || Math.abs(rival.offset - p.x) > CAR_WIDTH) continue;
    if (p.speed > rival.speed) {
      const keep = rival.speed + (p.speed - rival.speed) * RACE.collisionKeep;
      emit(state, 'crash', { strength: (p.speed - rival.speed) / RACE.maxSpeed });
      p.speed = keep;
      p.x += p.x >= rival.offset ? 0.16 : -0.16;
      rival.speed = Math.min(RACE.maxSpeed, rival.speed + 500);
      rival.offset += rival.offset >= p.x ? 0.2 : -0.2;
      state.shake = Math.max(state.shake, 0.7);
      burst(state, p.z + 150, p.x, 'sparks', 10);
    } else if (rival.speed > p.speed + 300) {
      rival.speed = p.speed + 200;
      rival.laneTarget = clamp(p.x + (rival.offset >= p.x ? 0.85 : -0.85), -0.85, 0.85);
    }
  }
}

/** Live ranking: finished cars by finish time first, then everyone by distance covered. */
export function standings(state) {
  const rows = [
    { gridIndex: 0, distance: state.player.distance, finished: state.player.finished, finishTime: state.player.finishTime, lap: state.player.lap },
    ...state.rivals.map((r) => ({ gridIndex: r.gridIndex, distance: r.distance, finished: r.finished, finishTime: r.finishTime, lap: r.lap })),
  ];
  rows.sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distance - a.distance;
  });
  return rows;
}

/** Advance the whole race one fixed step. `input` is {steer, throttle, brake, handbrake}. */
export function stepRace(state, track, dt, input) {
  state.events.length = 0;
  state.shake = Math.max(0, state.shake - dt * 2.2);
  for (const particle of state.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.z += particle.vz * dt;
  }
  state.particles = state.particles.filter((pt) => pt.age < pt.life);

  if (state.phase === PHASE_COUNTDOWN) {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (after !== before && after >= 1 && after <= 3) emit(state, 'beep');
    if (state.countdown <= 0) {
      state.phase = PHASE_RACE;
      state.raceTime = 0;
      state.player.lapStart = 0;
      state.banner = { text: 'GO!', until: 1.4 };
      emit(state, 'go');
    }
    return;
  }
  if (state.phase !== PHASE_RACE && state.phase !== PHASE_FINISHED) return;

  state.raceTime += dt;
  const beforePosition = state.player.position;
  if (state.phase === PHASE_RACE) stepPlayer(state, track, dt, input);
  else {
    // After the flag the car cruises itself to a stop while the results show.
    state.player.speed = Math.max(0, state.player.speed - 2600 * dt);
    state.player.prevZ = state.player.z;
    state.player.z = wrapZ(track, state.player.z + state.player.speed * dt);
  }
  for (const rival of state.rivals) stepRival(state, track, rival, dt);
  if (state.phase === PHASE_RACE) stepCollisions(state, track);

  const rows = standings(state);
  state.player.position = rows.findIndex((r) => r.gridIndex === 0) + 1;
  if (state.phase === PHASE_RACE && state.player.position < beforePosition) {
    emit(state, 'overtake', { position: state.player.position });
    state.banner = { text: `P${state.player.position}!`, until: state.raceTime + 1.6 };
  }
  if (state.banner && state.raceTime > state.banner.until) state.banner = null;
}

/** Speed readout in km/h for the HUD. */
export function speedKmh(speed) {
  return Math.round((speed / RACE.maxSpeed) * 242);
}
