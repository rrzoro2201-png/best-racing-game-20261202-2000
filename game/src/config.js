// Senja Grand Prix — shared constants: screen, road geometry, race rules and the sunset palette.

export const SCREEN = { width: 1280, height: 720 };

export const ROAD = {
  segmentLength: 200, // world units per road segment
  roadWidth: 2100, // half-width of the asphalt in world units
  rumbleLength: 3, // segments per red/white rumble band
  lanes: 3,
  drawDistance: 140, // segments rendered ahead of the camera
  fogDensity: 5, // exponential fog strength
  cameraHeight: 1050,
  fieldOfView: 100, // degrees; camera depth derives from this
  playerZ: 0, // filled in by physics once camera depth is known
};

export const RACE = {
  laps: 3,
  rivals: 7, // AI cars; with the player the field is 8
  maxSpeed: 12000, // world units per second, about 240 km/h on the readout
  accel: 2600,
  braking: -9000,
  decel: -1400,
  offRoadDecel: -6500,
  offRoadLimit: 3200, // top speed while off the asphalt
  centrifugal: 0.31, // how hard a curve pushes the car outward
  steerRate: 2.4, // playerX units per second at full speed
  handbrakeDecel: -11000,
  collisionKeep: 0.45, // fraction of speed kept after hitting a rival
};

// The sunset coastal palette: sky, sea, sand, asphalt and the two rumble bands.
export const COLORS = {
  skyTop: '#2b1055',
  skyMid: '#7597de',
  skyGlow: '#ff9a5a',
  sun: '#ffd97a',
  seaDeep: '#14506e',
  seaLight: '#2e86a8',
  sand: '#e3c184',
  sandDark: '#d4ae6e',
  grass: '#3f7d3a',
  grassDark: '#356b31',
  road: '#4a4a52',
  roadDark: '#43434b',
  rumbleA: '#d93b3b',
  rumbleB: '#f5f0e6',
  lane: '#f5f0e6',
  fog: '#f2a56b',
  mountainFar: '#5b3a6e',
  mountainNear: '#3c2450',
  hudPanel: 'rgba(16, 10, 28, 0.72)',
  hudText: '#ffffff',
  hudAccent: '#ffd97a',
};

// The eight cars on the grid: name, body colour, accent and silhouette variant (0..3).
export const GRID = [
  { name: 'YOU', body: '#e83e2f', accent: '#ffd97a', variant: 0, number: 7 },
  { name: 'LARAS', body: '#2f7de8', accent: '#ffffff', variant: 1, number: 12 },
  { name: 'BIMO', body: '#f2b705', accent: '#20303c', variant: 2, number: 3 },
  { name: 'SARI', body: '#7ac74f', accent: '#ffffff', variant: 3, number: 21 },
  { name: 'RAGA', body: '#9b5de5', accent: '#ffd97a', variant: 1, number: 9 },
  { name: 'DEWI', body: '#f15bb5', accent: '#ffffff', variant: 0, number: 5 },
  { name: 'ARIF', body: '#00bbf9', accent: '#20303c', variant: 2, number: 18 },
  { name: 'TITO', body: '#fee440', accent: '#e83e2f', variant: 3, number: 30 },
];

/** Deterministic PRNG (mulberry32) so staged screenshot scenes render identically every time. */
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clamp value into [min, max]. */
export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** Linear interpolation from a to b by t (0..1). */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Exponential ease-in used to blend curve and hill entries. */
export function easeIn(a, b, t) {
  return a + (b - a) * t * t;
}

/** Ease in-out used for hill crests. */
export function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

/** Format seconds as m:ss.mmm for the HUD and results. */
export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.---';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const millis = Math.floor((rest - whole) * 1000);
  return `${minutes}:${String(whole).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}
