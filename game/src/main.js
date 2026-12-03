// Senja Grand Prix — entry point. Wires the track, race simulation, renderer, input and sound
// into a fixed-timestep loop: a cruising demo behind the title, the countdown on the grid, the
// three-lap race, and the results. With ?shot=<scene> it stages a deterministic frame instead.

import { GRID, RACE, SCREEN, clamp } from './config.js';
import { paintAllCars } from './cars.js';
import { PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_RACE, PHASE_TITLE, PLAYER_Z, createRace, stepRace } from './physics.js';
import { buildTrack, findSegment, wrapZ } from './track.js';
import { getButtons, render, paintScenery } from './render.js';
import { enterPressed, initInput, inside, mousePos, readDriving, takeClick } from './input.js';
import { initAudio, playBeep, playCrash, playFinish, playOvertake, setEngine } from './audio.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const track = buildTrack();
const scenery = paintScenery();
const carSprites = paintAllCars(GRID);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') || 1);

let state = createRace(track);
let demo = createRace(track, 42);
demo.phase = PHASE_RACE;
demo.player.speed = 4200;
let view = { position: 0, skyOffset: 0, hillOffset: 0 };
let frame = 0;
let accumulator = 0;
let lastTime = performance.now();
let enterWasDown = false;

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

/** Start a fresh race: new grid, countdown running. */
function startRace() {
  state = createRace(track);
  state.phase = PHASE_COUNTDOWN;
  state.countdown = 3.6;
  setStatus('Senja Grand Prix: on the grid, countdown running.');
}

/** Simple autopilot for the title demo: full throttle, steer back toward the racing line. */
function demoInput() {
  const seg = findSegment(track, demo.player.z);
  const steer = clamp(-seg.curve * 0.32 - demo.player.x * 0.9, -1, 1);
  return { steer, throttle: true, brake: Math.abs(seg.curve) > 3.4, handbrake: false };
}

/** Camera position and parallax offsets follow whichever car the frame is showing. */
function updateView(active, dt) {
  const seg = findSegment(track, active.player.z);
  const speedRatio = active.player.speed / RACE.maxSpeed;
  view.position = wrapZ(track, active.player.z - PLAYER_Z);
  view.skyOffset += seg.curve * speedRatio * dt * 26;
  view.hillOffset += seg.curve * speedRatio * dt * 120;
}

/** Turn simulation events into sound and status announcements. */
function handleEvents() {
  for (const event of state.events) {
    if (event.type === 'beep') playBeep(false);
    else if (event.type === 'go') {
      playBeep(true);
      setStatus('GO! Race started.');
    } else if (event.type === 'crash') playCrash(event.strength ?? 0.4);
    else if (event.type === 'overtake') playOvertake();
    else if (event.type === 'lap') {
      playBeep(true);
      setStatus(`Lap ${event.lap} of ${RACE.laps}.`);
    } else if (event.type === 'finish') {
      playFinish();
      setStatus(`Finished in position ${state.player.position}.`);
    }
  }
}

/** Button hover id for the renderer, from the live mouse position. */
function hoverId() {
  const pos = mousePos();
  for (const btn of getButtons(state)) if (inside(pos, btn)) return btn.id;
  return null;
}

/** Clicks and Enter: start from the title, restart from the results; any press wakes audio. */
function handleUi() {
  const click = takeClick();
  const enter = enterPressed();
  const enterEdge = enter && !enterWasDown;
  enterWasDown = enter;
  if (click || enterEdge) initAudio();
  if (state.phase === PHASE_TITLE) {
    const btn = getButtons(state)[0];
    if (enterEdge || (click && inside(click, btn))) startRace();
  } else if (state.phase === PHASE_FINISHED) {
    const btn = getButtons(state)[0];
    if (enterEdge || (click && inside(click, btn))) startRace();
  }
}

function frameLoop(now) {
  requestAnimationFrame(frameLoop);
  frame += 1;
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  if (shotName) {
    updateView(state, STEP);
    render(ctx, state, track, scenery, carSprites, view, frame, null);
    window.__shotReady = true;
    return;
  }

  handleUi();
  accumulator += dt;
  let steps = 0;
  while (accumulator >= STEP && steps < 4) {
    if (state.phase === PHASE_TITLE) {
      stepRace(demo, track, STEP, demoInput());
      if (demo.phase === PHASE_FINISHED) {
        demo = createRace(track, 42 + frame);
        demo.phase = PHASE_RACE;
        demo.player.speed = 4200;
      }
      updateView(demo, STEP);
    } else {
      stepRace(state, track, STEP, readDriving());
      updateView(state, STEP);
    }
    accumulator -= STEP;
    steps += 1;
  }
  if (steps === 4) accumulator = 0;

  handleEvents();
  const engineOn = state.phase === PHASE_RACE || state.phase === PHASE_COUNTDOWN;
  setEngine(state.player.speed / RACE.maxSpeed, engineOn);

  if (state.phase === PHASE_TITLE) {
    render(ctx, { ...demo, phase: PHASE_TITLE, banner: null }, track, scenery, carSprites, view, frame, hoverId());
  } else {
    render(ctx, state, track, scenery, carSprites, view, frame, hoverId());
  }
}

initInput(canvas);
if (shotName) {
  state = stageShot(shotName, track, shotSeed);
  updateView(state, STEP);
  setStatus(`Senja Grand Prix screenshot scene: ${shotName}.`);
} else {
  setStatus('Senja Grand Prix: title screen. Press Enter or click START RACE.');
}
requestAnimationFrame(frameLoop);
