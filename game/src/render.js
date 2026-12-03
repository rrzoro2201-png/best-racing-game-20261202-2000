// Rendering: projects the segment road into a pseudo-3D sunset scene — gradient sky and sun,
// parallax mountains, sea glitter beside the beach sections, palms, grandstands, the start
// gantry with its lights — then the cars, particles, skid marks and the HUD (lap, position,
// speed, times, minimap), plus the title and results screens.

import { COLORS, GRID, RACE, ROAD, SCREEN, clamp, formatTime, lerp, makeRng } from './config.js';
import { PLAYER_Z, PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_TITLE, cameraDepth, speedKmh, standings } from './physics.js';
import { findSegment } from './track.js';

const W = SCREEN.width;
const H = SCREEN.height;
const SEG = ROAD.segmentLength;
const DEPTH = cameraDepth();

/** Project a world point into camera and screen space. */
function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = DEPTH / p.camera.z;
  p.screen.x = Math.round(W / 2 + (p.screen.scale * p.camera.x * W) / 2);
  p.screen.y = Math.round(H / 2 - (p.screen.scale * p.camera.y * H) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD.roadWidth * W) / 2);
}

/** Filled trapezoid between two screen rows — the workhorse of the road drawing. */
function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

/** Exponential fog factor for a segment n steps ahead. */
function fogFactor(n) {
  return 1 - Math.pow(Math.E, -(n / ROAD.drawDistance) * ROAD.fogDensity * (n / ROAD.drawDistance));
}

// ---------------------------------------------------------------- scenery sprites
// Each roadside object is painted once onto its own canvas, then stamped scaled by distance.

function paintCanvas(w, h, painter) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  painter(canvas.getContext('2d'), w, h);
  return canvas;
}

function paintPalm(ctx, w, h) {
  ctx.strokeStyle = '#6e4a2f';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(w / 2, h);
  ctx.quadraticCurveTo(w / 2 - 12, h * 0.55, w / 2 + 16, h * 0.3);
  ctx.stroke();
  ctx.strokeStyle = '#2e7d46';
  ctx.lineWidth = 7;
  for (let i = 0; i < 7; i += 1) {
    const a = -0.4 - i * 0.42;
    ctx.beginPath();
    ctx.moveTo(w / 2 + 16, h * 0.3);
    ctx.quadraticCurveTo(w / 2 + 16 + Math.cos(a) * 46, h * 0.3 + Math.sin(a) * 30 - 14, w / 2 + 16 + Math.cos(a) * 72, h * 0.3 + Math.sin(a) * 44 + 16);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.arc(w / 2 + 10, h * 0.32, 6, 0, Math.PI * 2);
  ctx.arc(w / 2 + 22, h * 0.34, 5, 0, Math.PI * 2);
  ctx.fill();
}

function paintPine(ctx, w, h) {
  ctx.fillStyle = '#5a3d26';
  ctx.fillRect(w / 2 - 4, h * 0.78, 8, h * 0.22);
  ctx.fillStyle = '#1f5c38';
  for (let i = 0; i < 3; i += 1) {
    const y = h * (0.12 + i * 0.24);
    const half = w * (0.16 + i * 0.11);
    ctx.beginPath();
    ctx.moveTo(w / 2, y);
    ctx.lineTo(w / 2 + half, y + h * 0.3);
    ctx.lineTo(w / 2 - half, y + h * 0.3);
    ctx.closePath();
    ctx.fill();
  }
}

function paintRock(ctx, w, h) {
  ctx.fillStyle = '#7a7268';
  ctx.beginPath();
  ctx.moveTo(w * 0.1, h);
  ctx.lineTo(w * 0.25, h * 0.45);
  ctx.lineTo(w * 0.55, h * 0.3);
  ctx.lineTo(w * 0.85, h * 0.55);
  ctx.lineTo(w * 0.92, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#968c7e';
  ctx.beginPath();
  ctx.moveTo(w * 0.25, h * 0.45);
  ctx.lineTo(w * 0.55, h * 0.3);
  ctx.lineTo(w * 0.6, h * 0.6);
  ctx.lineTo(w * 0.35, h * 0.7);
  ctx.closePath();
  ctx.fill();
}

function paintLamp(ctx, w, h) {
  ctx.fillStyle = '#2c3038';
  ctx.fillRect(w / 2 - 3, h * 0.2, 6, h * 0.8);
  ctx.fillRect(w / 2 - 3, h * 0.16, w * 0.3, 6);
  const glow = ctx.createRadialGradient(w * 0.78, h * 0.2, 2, w * 0.78, h * 0.2, 26);
  glow.addColorStop(0, 'rgba(255,230,160,0.95)');
  glow.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.2, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.2, 7, 0, Math.PI * 2);
  ctx.fill();
}

function paintSign(ctx, w, h, dir) {
  ctx.fillStyle = '#3a3f4a';
  ctx.fillRect(w / 2 - 3, h * 0.4, 6, h * 0.6);
  ctx.fillStyle = '#f5f0e6';
  ctx.fillRect(w * 0.08, h * 0.08, w * 0.84, h * 0.34);
  ctx.strokeStyle = '#20303c';
  ctx.lineWidth = 4;
  ctx.strokeRect(w * 0.08, h * 0.08, w * 0.84, h * 0.34);
  ctx.fillStyle = '#d93b3b';
  for (let i = 0; i < 3; i += 1) {
    const x = w * (0.2 + i * 0.24);
    ctx.beginPath();
    if (dir > 0) {
      ctx.moveTo(x, h * 0.14);
      ctx.lineTo(x + w * 0.14, h * 0.25);
      ctx.lineTo(x, h * 0.36);
    } else {
      ctx.moveTo(x + w * 0.14, h * 0.14);
      ctx.lineTo(x, h * 0.25);
      ctx.lineTo(x + w * 0.14, h * 0.36);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function paintStand(ctx, w, h) {
  const rng = makeRng(777);
  ctx.fillStyle = '#4a3a5e';
  ctx.fillRect(w * 0.04, h * 0.3, w * 0.92, h * 0.7);
  for (let row = 0; row < 5; row += 1) {
    const y = h * (0.38 + row * 0.12);
    ctx.fillStyle = row % 2 ? '#5b4870' : '#52406a';
    ctx.fillRect(w * 0.06, y, w * 0.88, h * 0.11);
    for (let i = 0; i < 26; i += 1) {
      const hue = ['#ffd97a', '#f15bb5', '#7ac74f', '#ffffff', '#00bbf9', '#f2b705'][Math.floor(rng() * 6)];
      ctx.fillStyle = hue;
      ctx.beginPath();
      ctx.arc(w * 0.09 + rng() * w * 0.82, y + h * 0.05, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#e83e2f';
  ctx.fillRect(w * 0.2, h * 0.31, w * 0.6, h * 0.07);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SENJA', w / 2, h * 0.31 + 13);
  ctx.fillStyle = '#2b1055';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.3);
  ctx.lineTo(w * 0.5, h * 0.1);
  ctx.lineTo(w, h * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd97a';
  ctx.fillRect(0, h * 0.28, w, 5);
}

function paintGantry(ctx, w, h) {
  ctx.fillStyle = '#2c3038';
  ctx.fillRect(w * 0.015, h * 0.3, 16, h * 0.7);
  ctx.fillRect(w * 0.965, h * 0.3, 16, h * 0.7);
  ctx.fillStyle = '#20303c';
  ctx.fillRect(0, h * 0.06, w, h * 0.34);
  const sq = 11;
  for (let x = 0; x < w / sq; x += 1) {
    for (let y = 0; y < 2; y += 1) {
      ctx.fillStyle = (x + y) % 2 ? '#f5f0e6' : '#14141a';
      ctx.fillRect(x * sq, h * 0.06 + y * sq, sq, sq);
    }
  }
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SENJA GRAND PRIX', w / 2, h * 0.06 + 2 * sq + 36);
  ctx.fillStyle = '#14141a';
  ctx.fillRect(w * 0.435, h * 0.4, w * 0.13, h * 0.22);
  ctx.fillStyle = '#3a3f4a';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(w * (0.47 + i * 0.03), h * 0.51, 12, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintLighthouse(ctx, w, h) {
  ctx.fillStyle = '#7a7268';
  ctx.beginPath();
  ctx.moveTo(w * 0.2, h);
  ctx.lineTo(w * 0.38, h * 0.86);
  ctx.lineTo(w * 0.66, h * 0.86);
  ctx.lineTo(w * 0.84, h);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i % 2 ? '#d93b3b' : '#f5f0e6';
    const y = h * (0.24 + i * 0.125);
    const half = w * (0.13 + i * 0.012);
    ctx.fillRect(w / 2 - half, y, half * 2, h * 0.125);
  }
  ctx.fillStyle = '#20303c';
  ctx.fillRect(w * 0.38, h * 0.14, w * 0.24, h * 0.1);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(w * 0.44, h * 0.16, w * 0.12, h * 0.06);
  ctx.fillStyle = '#14141a';
  ctx.beginPath();
  ctx.moveTo(w * 0.34, h * 0.14);
  ctx.lineTo(w * 0.5, h * 0.04);
  ctx.lineTo(w * 0.66, h * 0.14);
  ctx.closePath();
  ctx.fill();
  const beam = ctx.createLinearGradient(w * 0.5, h * 0.19, w, h * 0.1);
  beam.addColorStop(0, 'rgba(255,233,168,0.5)');
  beam.addColorStop(1, 'rgba(255,233,168,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.19);
  ctx.lineTo(w, h * 0.02);
  ctx.lineTo(w, h * 0.3);
  ctx.closePath();
  ctx.fill();
}

function paintUmbrella(ctx, w, h) {
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w / 2, h);
  ctx.lineTo(w / 2 + 6, h * 0.4);
  ctx.stroke();
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 ? '#f5f0e6' : '#f15bb5';
    ctx.beginPath();
    ctx.moveTo(w / 2 + 6, h * 0.36);
    ctx.arc(w / 2 + 6, h * 0.42, w * 0.42, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#00bbf9';
  ctx.fillRect(w * 0.24, h * 0.92, w * 0.4, h * 0.06);
}

function paintBoat(ctx, w, h) {
  ctx.fillStyle = '#f5f0e6';
  ctx.beginPath();
  ctx.moveTo(w * 0.52, h * 0.08);
  ctx.lineTo(w * 0.52, h * 0.62);
  ctx.lineTo(w * 0.86, h * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath();
  ctx.moveTo(w * 0.48, h * 0.2);
  ctx.lineTo(w * 0.48, h * 0.62);
  ctx.lineTo(w * 0.2, h * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a4b2f';
  ctx.beginPath();
  ctx.moveTo(w * 0.08, h * 0.66);
  ctx.lineTo(w * 0.92, h * 0.66);
  ctx.lineTo(w * 0.8, h * 0.86);
  ctx.lineTo(w * 0.2, h * 0.86);
  ctx.closePath();
  ctx.fill();
}

function paintBillboard(ctx, w, h) {
  ctx.fillStyle = '#3a3f4a';
  ctx.fillRect(w * 0.46, h * 0.5, 10, h * 0.5);
  const grad = ctx.createLinearGradient(0, 0, w, h * 0.5);
  grad.addColorStop(0, '#ff9a5a');
  grad.addColorStop(1, '#9b5de5');
  ctx.fillStyle = grad;
  ctx.fillRect(w * 0.04, h * 0.06, w * 0.92, h * 0.44);
  ctx.strokeStyle = '#f5f0e6';
  ctx.lineWidth = 5;
  ctx.strokeRect(w * 0.04, h * 0.06, w * 0.92, h * 0.44);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SENJA', w / 2, h * 0.3);
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('COASTAL CUP', w / 2, h * 0.42);
}

function paintFlag(ctx, w, h) {
  ctx.fillStyle = '#c8ccd4';
  ctx.fillRect(w * 0.46, h * 0.06, 5, h * 0.94);
  const sq = 11;
  for (let x = 0; x < 5; x += 1) {
    for (let y = 0; y < 3; y += 1) {
      ctx.fillStyle = (x + y) % 2 ? '#f5f0e6' : '#14141a';
      ctx.fillRect(w * 0.46 + 5 + x * sq, h * 0.08 + y * sq + Math.sin(x * 1.2) * 2, sq, sq);
    }
  }
}

/** Paint every scenery type once. Widths are in road half-widths for the projection stamp. */
export function paintScenery() {
  return {
    palm: { img: paintCanvas(180, 240, paintPalm), width: 0.85 },
    pine: { img: paintCanvas(160, 240, paintPine), width: 0.8 },
    rock: { img: paintCanvas(180, 110, paintRock), width: 0.9 },
    lamp: { img: paintCanvas(120, 260, paintLamp), width: 0.5 },
    signL: { img: paintCanvas(150, 170, (c, w, h) => paintSign(c, w, h, -1)), width: 0.55 },
    signR: { img: paintCanvas(150, 170, (c, w, h) => paintSign(c, w, h, 1)), width: 0.55 },
    stand: { img: paintCanvas(360, 200, paintStand), width: 2.4 },
    gantry: { img: paintCanvas(800, 200, paintGantry), width: 3.0 },
    lighthouse: { img: paintCanvas(220, 340, paintLighthouse), width: 1.5 },
    umbrella: { img: paintCanvas(170, 150, paintUmbrella), width: 0.8 },
    boat: { img: paintCanvas(200, 160, paintBoat), width: 1.1 },
    billboard: { img: paintCanvas(300, 220, paintBillboard), width: 1.6 },
    flag: { img: paintCanvas(120, 240, paintFlag), width: 0.45 },
  };
}

// ---------------------------------------------------------------- background

/** Sunset sky, sun, drifting clouds and two parallax mountain ridges. */
function renderBackground(ctx, skyOffset, hillOffset, frame) {
  const horizon = H * 0.52;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.45, COLORS.skyMid);
  sky.addColorStop(0.8, COLORS.skyGlow);
  sky.addColorStop(1, '#ffc98a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon + 2);

  const sunX = W * 0.72 - (skyOffset % (W * 2)) * 0.4;
  const sun = ctx.createRadialGradient(sunX, horizon - 74, 6, sunX, horizon - 74, 170);
  sun.addColorStop(0, 'rgba(255,240,190,0.95)');
  sun.addColorStop(0.25, 'rgba(255,205,120,0.75)');
  sun.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(sunX - 180, horizon - 250, 360, 360);
  ctx.fillStyle = COLORS.sun;
  ctx.beginPath();
  ctx.arc(sunX, horizon - 74, 40, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,190,160,0.5)';
  for (let i = 0; i < 5; i += 1) {
    const cx = ((i * 340 + frame * 0.06 - skyOffset * 0.3) % (W + 300) + W + 300) % (W + 300) - 150;
    const cy = 40 + i * 26;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 90, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 50, cy + 6, 60, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const ridge = (offset, base, amp, color, seed) => {
    const rng = makeRng(seed);
    const pts = [];
    for (let x = 0; x <= W + 120; x += 120) pts.push(base - rng() * amp);
    ctx.fillStyle = color;
    ctx.beginPath();
    const shift = -((offset % 120) + 120) % 120;
    ctx.moveTo(shift - 120, horizon + 2);
    for (let i = 0; i < pts.length; i += 1) ctx.lineTo(shift - 120 + i * 120, pts[i]);
    ctx.lineTo(W + 120, horizon + 2);
    ctx.closePath();
    ctx.fill();
  };
  ridge(hillOffset * 0.5, horizon - 26, 74, COLORS.mountainFar, 41);
  ridge(hillOffset, horizon - 6, 48, COLORS.mountainNear, 97);
}

// ---------------------------------------------------------------- road

/** One segment's ground, sea edge, rumbles, asphalt, lanes and the checkered finish strip. */
function renderSegment(ctx, track, seg, frame) {
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const band = Math.floor(seg.index / ROAD.rumbleLength) % 2 === 0;
  const ground = seg.sand ? (band ? COLORS.sand : COLORS.sandDark) : band ? COLORS.grass : COLORS.grassDark;
  ctx.fillStyle = ground;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);

  if (seg.sea !== 0) {
    ctx.fillStyle = band ? COLORS.seaLight : COLORS.seaDeep;
    if (seg.sea < 0) ctx.fillRect(0, p2.y, Math.max(0, p2.x - p2.w * 2.6), p1.y - p2.y);
    else ctx.fillRect(p2.x + p2.w * 2.6, p2.y, W, p1.y - p2.y);
    // Sun glitter: a bright streak on some bands, drifting with the frame counter.
    if ((seg.index + Math.floor(frame / 14)) % 5 === 0 && p1.y - p2.y > 3) {
      ctx.fillStyle = 'rgba(255,233,168,0.5)';
      const gx = seg.sea < 0 ? W * 0.1 + (seg.index % 7) * 9 : W * 0.78 + (seg.index % 7) * 9;
      ctx.fillRect(gx, (p1.y + p2.y) / 2, 26, 2);
    }
  }

  const r1 = p1.w / 7;
  const r2 = p2.w / 7;
  const rumble = band ? COLORS.rumbleA : COLORS.rumbleB;
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, rumble);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, rumble);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, band ? COLORS.road : COLORS.roadDark);

  if (band) {
    const lw1 = Math.max(1, p1.w / 40);
    const lw2 = Math.max(1, p2.w / 40);
    for (const laneX of [-1 / 3, 1 / 3]) {
      polygon(
        ctx,
        p1.x + laneX * p1.w - lw1, p1.y, p1.x + laneX * p1.w + lw1, p1.y,
        p2.x + laneX * p2.w + lw2, p2.y, p2.x + laneX * p2.w - lw2, p2.y,
        COLORS.lane,
      );
    }
  }

  // The checkered finish strip painted across the asphalt at the start segment.
  if (seg.index === track.startSeg || seg.index === track.startSeg + 1) {
    const cols = 10;
    for (let c = 0; c < cols; c += 1) {
      const t0 = c / cols;
      const t1 = (c + 1) / cols;
      const xa1 = lerp(p1.x - p1.w, p1.x + p1.w, t0);
      const xa2 = lerp(p1.x - p1.w, p1.x + p1.w, t1);
      const xb1 = lerp(p2.x - p2.w, p2.x + p2.w, t0);
      const xb2 = lerp(p2.x - p2.w, p2.x + p2.w, t1);
      polygon(ctx, xa1, p1.y, xa2, p1.y, xb2, p2.y, xb1, p2.y, (c + seg.index) % 2 ? '#f5f0e6' : '#14141a');
    }
  }

  if (seg.fog > 0.02) {
    ctx.globalAlpha = clamp(seg.fog, 0, 0.92);
    ctx.fillStyle = COLORS.fog;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    ctx.globalAlpha = 1;
  }
}

/** Stamp a sprite (scenery or car) at a segment, scaled and clipped by the hill crest. */
function stampSprite(ctx, seg, img, offset, widthHalfWidths, percent = 0) {
  const scale = lerp(seg.p1.screen.scale, seg.p2.screen.scale, percent);
  const destW = scale * widthHalfWidths * ROAD.roadWidth * (W / 2);
  const destH = destW * (img.height / img.width);
  const destX = lerp(seg.p1.screen.x, seg.p2.screen.x, percent) + scale * offset * ROAD.roadWidth * (W / 2) - destW / 2;
  const destY = lerp(seg.p1.screen.y, seg.p2.screen.y, percent) - destH;
  const clipH = seg.clip ? destY + destH - seg.clip : 0;
  if (clipH < destH) {
    ctx.drawImage(img, 0, 0, img.width, img.height * (1 - clipH / destH), destX, destY, destW, destH - clipH);
  }
  return { x: destX, y: destY, w: destW, h: destH };
}

/** Start lights over the gantry beam: reds during the countdown, green on GO. */
function renderStartLights(ctx, state, gantryBox) {
  if (!gantryBox || gantryBox.w < 60) return;
  const lit = state.phase === PHASE_COUNTDOWN ? clamp(Math.ceil(state.countdown), 0, 3) : state.phase === 'race' && state.raceTime < 1.2 ? 3 : -1;
  if (lit < 0) return;
  const cx = gantryBox.x + gantryBox.w / 2;
  const cy = gantryBox.y + gantryBox.h * 0.51;
  const r = gantryBox.w * 0.015;
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = state.phase === PHASE_COUNTDOWN ? (i < lit ? '#ff3b30' : '#3a3f4a') : '#37d67a';
    ctx.beginPath();
    ctx.arc(cx + (i - 1) * gantryBox.w * 0.03, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Dark skid streaks the player's slides left on the asphalt. */
function renderSkidMarks(ctx, state, track, position, playerX, playerY) {
  ctx.fillStyle = 'rgba(16,16,20,0.5)';
  for (const mark of state.skidMarks) {
    const seg = findSegment(track, mark.z);
    const p = seg.p1;
    const camZ = mark.z - position + (mark.z < position ? track.length : 0);
    if (camZ < SEG * 0.6 || camZ > SEG * 30) continue;
    const scale = DEPTH / camZ;
    const sx = W / 2 + (scale * (mark.x * ROAD.roadWidth - playerX * ROAD.roadWidth) * W) / 2;
    const sy = H / 2 - (scale * (p.world.y - playerY - ROAD.cameraHeight) * H) / 2;
    const w = Math.max(1.5, scale * 90 * (W / 2) * 0.02);
    ctx.fillRect(sx - w / 2, sy, w, Math.max(1, w * 0.5));
  }
}

/** Dust, smoke and spark particles projected at their world spots. */
function renderParticles(ctx, state, track, position, playerX, playerY) {
  for (const pt of state.particles) {
    const seg = findSegment(track, pt.z);
    const camZ = pt.z - position + (pt.z < position ? track.length : 0);
    if (camZ < SEG * 0.5 || camZ > SEG * 40) continue;
    const scale = DEPTH / camZ;
    const sx = W / 2 + (scale * (pt.x * ROAD.roadWidth - playerX * ROAD.roadWidth) * W) / 2;
    const sy = H / 2 - (scale * (seg.p1.world.y - playerY - ROAD.cameraHeight) * H) / 2;
    const size = Math.max(2, scale * 260 * pt.size * (1 + pt.age));
    const alpha = clamp(1 - pt.age / pt.life, 0, 1);
    if (pt.kind === 'sparks') {
      ctx.strokeStyle = `rgba(255,${170 + Math.floor(alpha * 60)},60,${alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy - size * 0.4);
      ctx.lineTo(sx + size * 0.3, sy - size * 0.7);
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.kind === 'smoke' ? `rgba(210,210,215,${alpha * 0.55})` : `rgba(216,178,110,${alpha * 0.6})`;
      ctx.beginPath();
      ctx.arc(sx, sy - size * 0.3, size * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The player's own car, big at the bottom of the frame, leaning and bouncing with the road. */
function renderPlayerCar(ctx, state, carSprites, frame) {
  const p = state.player;
  const scale = DEPTH / PLAYER_Z;
  const destW = scale * 0.3 * ROAD.roadWidth * (W / 2);
  const img = p.braking ? carSprites[0].braking : carSprites[0].normal;
  const destH = destW * (img.height / img.width);
  const speedRatio = p.speed / RACE.maxSpeed;
  const bounce = Math.sin(frame * 0.9) * speedRatio * 2.4 + (p.offRoad ? Math.sin(frame * 2.7) * 3 : 0);
  const destX = W / 2 - destW / 2 + p.steerVisual * 14;
  const destY = H - destH - 6 + bounce;

  // Exhaust flame while accelerating hard.
  if (p.speed > 7000 && state.phase === 'race') {
    const flick = 0.7 + Math.abs(Math.sin(frame * 1.7)) * 0.5;
    ctx.fillStyle = 'rgba(255,150,60,0.85)';
    for (const fx of [0.3, 0.7]) {
      ctx.beginPath();
      ctx.moveTo(destX + destW * fx - 5, destY + destH * 0.88);
      ctx.lineTo(destX + destW * fx + 5, destY + destH * 0.88);
      ctx.lineTo(destX + destW * fx, destY + destH * 0.88 + 15 * flick);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.save();
  ctx.translate(destX + destW / 2, destY + destH / 2);
  ctx.rotate(p.steerVisual * 0.045 + (p.drifting ? p.steerVisual * 0.05 : 0));
  ctx.drawImage(img, -destW / 2, -destH / 2, destW, destH);
  ctx.restore();
}

// ---------------------------------------------------------------- HUD and screens

function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function hudText(ctx, text, x, y, size, color = COLORS.hudText, align = 'left') {
  ctx.font = `bold ${size}px Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = 'rgba(10,6,18,0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** Minimap: the circuit outline with a dot per car, player ringed in white. */
function renderMinimap(ctx, state, track) {
  const box = { x: 18, y: H - 178, w: 196, h: 160 };
  hudPanel(ctx, box.x, box.y, box.w, box.h);
  const { points, minX, maxX, minY, maxY } = track.minimap;
  const sx = (box.w - 24) / Math.max(1, (maxX - minX) * 1.45);
  const sy = (box.h - 24) / Math.max(1, maxY - minY);
  const s = Math.min(sx, sy);
  const ox = box.x + box.w / 2 - ((minX + maxX) / 2) * s * 1.45;
  const oy = box.y + box.h / 2 - ((minY + maxY) / 2) * s;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  points.forEach((p, i) => {
    const x = ox + p.x * s * 1.45;
    const y = oy + p.y * s;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  const dot = (z, color, r, ring) => {
    const p = points[Math.floor(z / SEG) % points.length];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + p.x * s * 1.45, oy + p.y * s, r, 0, Math.PI * 2);
    ctx.fill();
    if (ring) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  };
  for (const rival of state.rivals) dot(rival.z, GRID[rival.gridIndex].body, 4, false);
  dot(state.player.z, '#ffffff', 5.5, true);
  hudText(ctx, 'SENJA CIRCUIT', box.x + box.w / 2, box.y + 13, 11, COLORS.hudAccent, 'center');
}

/** Lap, position, speed, times, corner name, banner and the countdown numeral. */
function renderHud(ctx, state, track) {
  const p = state.player;
  hudPanel(ctx, 18, 16, 252, 104);
  hudText(ctx, `LAP ${Math.min(p.lap, RACE.laps)}/${RACE.laps}`, 34, 44, 34);
  hudText(ctx, `POS ${p.position}/8`, 34, 86, 34, COLORS.hudAccent);
  const zone = findSegment(track, p.z).zone;
  hudText(ctx, zone.toUpperCase(), 34, 112, 13, 'rgba(255,255,255,0.75)');

  hudPanel(ctx, W - 270, 16, 252, 104);
  hudText(ctx, formatTime(state.raceTime), W - 34, 44, 30, COLORS.hudText, 'right');
  hudText(ctx, `BEST ${formatTime(p.bestLap ?? NaN)}`, W - 34, 82, 19, 'rgba(255,255,255,0.85)', 'right');
  hudText(ctx, p.lastLap ? `LAST ${formatTime(p.lastLap)}` : 'LAST --:--.---', W - 34, 106, 15, 'rgba(255,255,255,0.65)', 'right');

  const kmh = speedKmh(p.speed);
  hudPanel(ctx, W - 236, H - 118, 218, 100);
  hudText(ctx, String(kmh), W - 96, H - 82, 58, kmh > 200 ? '#ff9a5a' : COLORS.hudText, 'right');
  hudText(ctx, 'km/h', W - 36, H - 66, 20, COLORS.hudAccent, 'right');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(W - 218, H - 42, 182, 10);
  ctx.fillStyle = kmh > 200 ? '#ff9a5a' : COLORS.hudAccent;
  ctx.fillRect(W - 218, H - 42, 182 * clamp(p.speed / RACE.maxSpeed, 0, 1), 10);

  renderMinimap(ctx, state, track);

  if (p.offRoad && state.phase === 'race') hudText(ctx, 'OFF ROAD!', W / 2, H - 130, 24, '#ff9a5a', 'center');
  if (p.drifting) hudText(ctx, 'DRIFT!', W / 2, H - 160, 24, COLORS.hudAccent, 'center');

  if (state.banner) {
    ctx.font = 'bold 76px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(10,6,18,0.85)';
    ctx.strokeText(state.banner.text, W / 2, 150);
    ctx.fillStyle = COLORS.hudAccent;
    ctx.fillText(state.banner.text, W / 2, 150);
  }

  if (state.phase === PHASE_COUNTDOWN) {
    const n = Math.ceil(state.countdown);
    if (n >= 1 && n <= 3) {
      ctx.font = 'bold 150px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(10,6,18,0.85)';
      ctx.strokeText(String(n), W / 2, 172);
      ctx.fillStyle = '#ff5a4e';
      ctx.fillText(String(n), W / 2, 172);
    }
    hudText(ctx, 'GET READY…', W / 2, 352, 26, '#ffffff', 'center');
  }
}

/** Clickable buttons per phase; main.js hit-tests mouse clicks against these. */
export function getButtons(state) {
  if (state.phase === PHASE_TITLE) return [{ id: 'start', x: W / 2 - 130, y: 452, w: 260, h: 64, label: 'START RACE' }];
  if (state.phase === PHASE_FINISHED) return [{ id: 'restart', x: W / 2 - 130, y: 560, w: 260, h: 60, label: 'RACE AGAIN' }];
  return [];
}

function renderButtons(ctx, state, hoverId) {
  for (const btn of getButtons(state)) {
    ctx.fillStyle = hoverId === btn.id ? '#ff9a5a' : '#e83e2f';
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffd97a';
    ctx.lineWidth = 3;
    ctx.stroke();
    hudText(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 28, '#ffffff', 'center');
  }
}

/** Title screen over the cruising demo: name, pitch, controls and the start button. */
function renderTitle(ctx, state, hoverId) {
  ctx.fillStyle = 'rgba(16,8,26,0.45)';
  ctx.fillRect(0, 0, W, H);
  hudText(ctx, 'SENJA', W / 2, 150, 104, COLORS.hudAccent, 'center');
  hudText(ctx, 'GRAND PRIX', W / 2, 232, 84, '#ffffff', 'center');
  hudText(ctx, '3 laps · 8 cars · one sunset coastal circuit', W / 2, 292, 24, 'rgba(255,255,255,0.9)', 'center');
  hudText(ctx, 'Beat the field through Beach Bend, the Lighthouse and the Harbour Hairpin.', W / 2, 326, 19, 'rgba(255,255,255,0.75)', 'center');
  renderButtons(ctx, state, hoverId);
  hudText(ctx, '↑ / W accelerate    ↓ / S brake    ← → / A D steer    SPACE handbrake', W / 2, 560, 21, '#ffffff', 'center');
  hudText(ctx, 'Brake early for the hairpin — the sand and the grass are slow, and so is a rival\'s rear bumper.', W / 2, 592, 17, 'rgba(255,255,255,0.75)', 'center');
  hudText(ctx, 'Click START RACE or press Enter', W / 2, 640, 18, COLORS.hudAccent, 'center');
}

/** Results: your place big, total and best lap, the full order, and the restart button. */
function renderResults(ctx, state, hoverId) {
  const p = state.player;
  ctx.fillStyle = 'rgba(16,8,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  hudPanel(ctx, W / 2 - 330, 96, 660, 440);
  hudText(ctx, 'FINISH!', W / 2, 140, 54, COLORS.hudAccent, 'center');
  hudText(ctx, `YOU FINISHED P${p.position}`, W / 2, 196, 40, '#ffffff', 'center');
  hudText(ctx, `Total ${formatTime(p.finishTime)}   ·   Best lap ${formatTime(p.bestLap)}`, W / 2, 238, 22, 'rgba(255,255,255,0.9)', 'center');
  const rows = standings(state);
  rows.forEach((row, i) => {
    const y = 282 + i * 30;
    const entry = GRID[row.gridIndex];
    ctx.fillStyle = entry.body;
    ctx.fillRect(W / 2 - 280, y - 10, 18, 18);
    const mine = row.gridIndex === 0;
    hudText(ctx, `${i + 1}. ${entry.name}`, W / 2 - 248, y, 20, mine ? COLORS.hudAccent : '#ffffff');
    const when = row.finished ? formatTime(row.finishTime) : `lap ${Math.min(row.lap, RACE.laps)}`;
    hudText(ctx, when, W / 2 + 280, y, 20, mine ? COLORS.hudAccent : 'rgba(255,255,255,0.85)', 'right');
  });
  renderButtons(ctx, state, hoverId);
}

// ---------------------------------------------------------------- frame

/**
 * Draw one frame: background, the road pass, scenery and cars back-to-front, the player's car,
 * then HUD and any screen overlay. `view` carries the camera position and parallax offsets.
 */
export function render(ctx, state, track, scenery, carSprites, view, frame, hoverId) {
  const position = view.position;
  const playerX = state.player.x;
  const baseSegment = findSegment(track, position);
  const basePercent = (position % SEG) / SEG;
  const playerSegment = findSegment(track, position + PLAYER_Z);
  const playerPercent = ((position + PLAYER_Z) % SEG) / SEG;
  const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
  const shakeX = state.shake > 0 ? Math.sin(frame * 3.1) * state.shake * 7 : 0;
  const shakeY = state.shake > 0 ? Math.cos(frame * 2.6) * state.shake * 5 : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);
  renderBackground(ctx, view.skyOffset, view.hillOffset, frame);

  // Assign rivals to their segments for this frame.
  for (const seg of track.segments) seg.cars.length = 0;
  for (const rival of state.rivals) findSegment(track, rival.z).cars.push(rival);

  let maxy = H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const cameraY = playerY + ROAD.cameraHeight;
  for (let n = 0; n < ROAD.drawDistance; n += 1) {
    const seg = track.segments[(baseSegment.index + n) % track.segments.length];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = fogFactor(n);
    seg.clip = maxy;
    const zOff = seg.looped ? track.length : 0;
    project(seg.p1, playerX * ROAD.roadWidth - x, cameraY, position - zOff);
    project(seg.p2, playerX * ROAD.roadWidth - x - dx, cameraY, position - zOff);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
    renderSegment(ctx, track, seg, frame);
    maxy = seg.p1.screen.y;
  }

  let gantryBox = null;
  for (let n = ROAD.drawDistance - 1; n > 0; n -= 1) {
    const seg = track.segments[(baseSegment.index + n) % track.segments.length];
    for (const sprite of seg.sprites) {
      const art = scenery[sprite.type];
      if (!art) continue;
      const box = stampSprite(ctx, seg, art.img, sprite.offset, art.width);
      if (sprite.type === 'gantry') gantryBox = box;
    }
    for (const rival of seg.cars) {
      const percent = (rival.z % SEG) / SEG;
      const art = rival.braking ? carSprites[rival.gridIndex].braking : carSprites[rival.gridIndex].normal;
      stampSprite(ctx, seg, art, rival.offset, 0.3, percent);
    }
  }
  renderStartLights(ctx, state, gantryBox);
  renderSkidMarks(ctx, state, track, position, playerX, playerY);
  renderParticles(ctx, state, track, position, playerX, playerY);
  renderPlayerCar(ctx, state, carSprites, frame);
  ctx.restore();

  // Soft vignette to keep the eye on the road.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(10,4,18,0)');
  vig.addColorStop(1, 'rgba(10,4,18,0.32)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  if (state.phase === PHASE_TITLE) renderTitle(ctx, state, hoverId);
  else if (state.phase === PHASE_FINISHED) renderResults(ctx, state, hoverId);
  else renderHud(ctx, state, track);
}
