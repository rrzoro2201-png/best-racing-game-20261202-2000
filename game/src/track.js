// The Senja coastal circuit: builds the segment list the renderer projects — curves, hills,
// roadside scenery, the start gantry and grandstands — plus the 2D outline the minimap draws.

import { COLORS, ROAD, easeIn, easeInOut, makeRng } from './config.js';

const SEG = ROAD.segmentLength;

/** One road segment: world ends, curve, scenery sprites, the cars currently on it, and its zone. */
function makeSegment(index, curve, y1, y2, zone) {
  return {
    index,
    curve,
    zone,
    p1: { world: { y: y1, z: index * SEG }, camera: {}, screen: {} },
    p2: { world: { y: y2, z: (index + 1) * SEG }, camera: {}, screen: {} },
    sprites: [],
    cars: [],
    looped: false,
    fog: 0,
    clip: 0,
    sea: 0, // -1 sea on the left, 1 sea on the right, 0 inland
    sand: false, // sandy shoulders instead of grass
  };
}

/** Accumulates segments section by section, easing curve and height in and out of each part. */
class TrackBuilder {
  constructor() {
    this.segments = [];
    this.y = 0;
  }

  lastY() {
    return this.segments.length === 0 ? 0 : this.segments[this.segments.length - 1].p2.world.y;
  }

  addSegment(curve, y, zone) {
    const n = this.segments.length;
    this.segments.push(makeSegment(n, curve, this.lastY(), y, zone));
  }

  addRoad(enter, hold, leave, curve, height, zone) {
    const startY = this.lastY();
    const endY = startY + height * SEG;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n += 1) this.addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total), zone);
    for (let n = 0; n < hold; n += 1) this.addSegment(curve, easeInOut(startY, endY, (enter + n) / total), zone);
    for (let n = 0; n < leave; n += 1) this.addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total), zone);
  }

  straight(length, zone) {
    this.addRoad(length, length, length, 0, 0, zone);
  }

  curve(length, curve, height, zone) {
    this.addRoad(length, length, length, curve, height, zone);
  }

  hill(length, height, zone) {
    this.addRoad(length, length, length, 0, height, zone);
  }

  sCurves(zone) {
    this.addRoad(10, 10, 10, -2, 6, zone);
    this.addRoad(10, 10, 10, 3, -8, zone);
    this.addRoad(10, 10, 10, -3, 4, zone);
    this.addRoad(10, 10, 10, 2, -6, zone);
  }

  downhillToEnd(length, zone) {
    this.addRoad(length, length, length, -1, -this.lastY() / SEG, zone);
  }
}

/** Put a scenery sprite on a segment; offset is in road half-widths from the centre line. */
function addSprite(segments, index, type, offset) {
  const seg = segments[((index % segments.length) + segments.length) % segments.length];
  seg.sprites.push({ type, offset });
}

/**
 * Build the whole circuit and dress it: grandstands and the gantry at the start, palms and
 * umbrellas along the beach, a lighthouse on the point, pines on the hill, billboards at the
 * harbour hairpin. Returns segments, track length, the start segment and the minimap outline.
 */
export function buildTrack() {
  const b = new TrackBuilder();
  b.straight(14, 'Start Straight');
  b.curve(30, 2, 4, 'Beach Bend');
  b.curve(18, -3, 6, 'Lighthouse Left');
  b.hill(24, 30, 'Hill Climb');
  b.sCurves('Senja Esses');
  b.curve(16, -5, -10, 'Harbour Hairpin');
  b.curve(20, 2, -6, 'Harbour Hairpin');
  b.straight(16, 'Back Straight');
  b.downhillToEnd(20, 'Back Straight');

  const segments = b.segments;
  const rng = makeRng(20261203);

  // Zone dressing: sea side and shoulder material per zone.
  for (const seg of segments) {
    if (seg.zone === 'Beach Bend' || seg.zone === 'Lighthouse Left') {
      seg.sea = -1;
      seg.sand = true;
    } else if (seg.zone === 'Harbour Hairpin') {
      seg.sea = 1;
      seg.sand = true;
    } else if (seg.zone === 'Start Straight') {
      seg.sea = -1;
      seg.sand = true;
    }
  }

  // Start/finish furniture: gantry over the line, grandstands both sides, flag poles.
  const startSeg = 6;
  addSprite(segments, startSeg, 'gantry', 0);
  for (let n = -4; n < 10; n += 1) {
    addSprite(segments, startSeg + n, 'stand', -2.6);
    addSprite(segments, startSeg + n, 'stand', 2.6);
  }
  for (let n = 0; n < 6; n += 1) {
    addSprite(segments, startSeg + n * 3, 'flag', -1.9);
    addSprite(segments, startSeg + n * 3, 'flag', 1.9);
  }

  // The lighthouse stands on the point at the end of Lighthouse Left.
  const lighthouseSeg = segments.findIndex((s) => s.zone === 'Hill Climb') - 3;
  addSprite(segments, lighthouseSeg, 'lighthouse', -3.4);
  addSprite(segments, lighthouseSeg + 2, 'rock', -2.4);

  // Scattered dressing by zone, seeded so every load dresses the same circuit.
  for (let n = 0; n < segments.length; n += 1) {
    const seg = segments[n];
    const r = rng();
    if (seg.zone === 'Beach Bend' || seg.zone === 'Lighthouse Left' || seg.zone === 'Start Straight') {
      if (r < 0.4) addSprite(segments, n, 'palm', 2.2 + rng() * 2.5);
      if (r > 0.84) addSprite(segments, n, 'umbrella', -1.85 - rng() * 0.5);
      if (n % 9 === 0) addSprite(segments, n, 'lamp', 1.7);
    } else if (seg.zone === 'Hill Climb' || seg.zone === 'Senja Esses') {
      if (r < 0.5) addSprite(segments, n, 'pine', (rng() < 0.5 ? -1 : 1) * (2.1 + rng() * 3));
      if (r > 0.85) addSprite(segments, n, 'rock', (rng() < 0.5 ? -1 : 1) * (2.4 + rng() * 2));
    } else if (seg.zone === 'Harbour Hairpin') {
      if (r < 0.3) addSprite(segments, n, 'boat', 3.2 + rng() * 3);
      if (r > 0.8) addSprite(segments, n, 'billboard', -2.5 - rng());
    } else {
      if (r < 0.35) addSprite(segments, n, 'palm', (rng() < 0.5 ? -1 : 1) * (2.2 + rng() * 2.5));
      if (n % 11 === 0) addSprite(segments, n, 'lamp', -1.7);
    }
    // Corner warning boards where the road bends hard.
    if (Math.abs(seg.curve) >= 3 && n % 6 === 0) {
      addSprite(segments, n, seg.curve > 0 ? 'signR' : 'signL', seg.curve > 0 ? -1.8 : 1.8);
    }
  }

  // The grid sits just before the line on the final segments; name them for the start.
  for (let n = segments.length - 9; n < segments.length; n += 1) segments[n].zone = 'Start Straight';

  // Minimap outline: integrate heading from the curve of each segment.
  const points = [];
  let heading = 0;
  let mx = 0;
  let my = 0;
  for (const seg of segments) {
    heading += seg.curve * 0.012;
    mx += Math.sin(heading) * 4;
    my -= Math.cos(heading) * 4;
    points.push({ x: mx, y: my });
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }

  return {
    segments,
    length: segments.length * SEG,
    startSeg,
    startZ: startSeg * SEG,
    minimap: { points, minX, maxX, minY, maxY },
    palette: COLORS,
  };
}

/** The segment containing world z (wraps around the circuit). */
export function findSegment(track, z) {
  const n = track.segments.length;
  return track.segments[Math.floor(z / SEG) % n];
}

/** Wrap a z position into [0, track length). */
export function wrapZ(track, z) {
  const len = track.length;
  return ((z % len) + len) % len;
}
