// The eight race cars: each is painted once onto its own small canvas (rear view, the way the
// chase camera sees it) with a silhouette that tells it apart — GT coupe, open roadster, rally
// hatch and vintage racer — in its own colours with its race number on the tail.

const SPRITE_W = 260;
const SPRITE_H = 150;

/** Darken or lighten a #rrggbb colour by a factor (below 1 darkens, above 1 lightens). */
function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
}

/** Rounded rectangle path helper for body panels. */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Two fat rear tyres with rims, drawn under the body. */
function drawWheels(ctx, w, h, wide) {
  const tyreW = wide ? 34 : 28;
  const tyreH = 44;
  for (const side of [-1, 1]) {
    const x = w / 2 + side * (w * 0.36) - tyreW / 2;
    const y = h - tyreH - 4;
    ctx.fillStyle = '#14141a';
    rr(ctx, x, y, tyreW, tyreH, 8);
    ctx.fill();
    ctx.fillStyle = '#3a3f4a';
    rr(ctx, x + 5, y + 8, tyreW - 10, tyreH - 16, 6);
    ctx.fill();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(x + tyreW / 2, y + tyreH / 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Tail lights, number plate and exhausts shared by every silhouette. */
function drawTailDetails(ctx, entry, w, y, braking) {
  ctx.fillStyle = braking ? '#ff5a4e' : '#a3231b';
  rr(ctx, w * 0.16, y, w * 0.2, 12, 5);
  ctx.fill();
  rr(ctx, w * 0.64, y, w * 0.2, 12, 5);
  ctx.fill();
  if (braking) {
    ctx.fillStyle = 'rgba(255,90,78,0.35)';
    rr(ctx, w * 0.14, y - 3, w * 0.24, 18, 8);
    ctx.fill();
    rr(ctx, w * 0.62, y - 3, w * 0.24, 18, 8);
    ctx.fill();
  }
  ctx.fillStyle = '#f5f0e6';
  rr(ctx, w * 0.42, y - 2, w * 0.16, 22, 3);
  ctx.fill();
  ctx.fillStyle = '#20303c';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(entry.number), w / 2, y + 10);
  ctx.fillStyle = '#555b66';
  ctx.beginPath();
  ctx.arc(w * 0.3, y + 30, 5, 0, Math.PI * 2);
  ctx.arc(w * 0.7, y + 30, 5, 0, Math.PI * 2);
  ctx.fill();
}

/** Variant 0: low GT coupe with a wide rear wing. */
function drawCoupe(ctx, entry, w, h, braking) {
  drawWheels(ctx, w, h, true);
  ctx.fillStyle = shade(entry.body, 0.72);
  rr(ctx, w * 0.08, h * 0.52, w * 0.84, h * 0.34, 14);
  ctx.fill();
  ctx.fillStyle = entry.body;
  rr(ctx, w * 0.1, h * 0.44, w * 0.8, h * 0.34, 16);
  ctx.fill();
  ctx.fillStyle = shade(entry.body, 1.18);
  rr(ctx, w * 0.14, h * 0.46, w * 0.72, h * 0.1, 10);
  ctx.fill();
  ctx.fillStyle = shade(entry.body, 0.9);
  rr(ctx, w * 0.24, h * 0.22, w * 0.52, h * 0.26, 14);
  ctx.fill();
  ctx.fillStyle = '#141c26';
  rr(ctx, w * 0.3, h * 0.27, w * 0.4, h * 0.15, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  rr(ctx, w * 0.33, h * 0.29, w * 0.12, h * 0.1, 6);
  ctx.fill();
  ctx.fillStyle = '#14141a';
  rr(ctx, w * 0.06, h * 0.16, w * 0.88, 10, 5);
  ctx.fill();
  ctx.fillRect(w * 0.2, h * 0.16 + 10, 8, h * 0.14);
  ctx.fillRect(w * 0.76, h * 0.16 + 10, 8, h * 0.14);
  ctx.fillStyle = entry.accent;
  ctx.fillRect(w * 0.06, h * 0.16, w * 0.88, 3);
  drawTailDetails(ctx, entry, w, h * 0.6, braking);
}

/** Variant 1: open-top roadster; the driver's helmet and roll bar show over the tail. */
function drawRoadster(ctx, entry, w, h, braking) {
  drawWheels(ctx, w, h, false);
  ctx.fillStyle = shade(entry.body, 0.72);
  rr(ctx, w * 0.12, h * 0.56, w * 0.76, h * 0.3, 16);
  ctx.fill();
  ctx.fillStyle = entry.body;
  rr(ctx, w * 0.14, h * 0.46, w * 0.72, h * 0.32, 18);
  ctx.fill();
  ctx.fillStyle = shade(entry.body, 1.18);
  rr(ctx, w * 0.18, h * 0.48, w * 0.64, h * 0.09, 9);
  ctx.fill();
  ctx.fillStyle = '#2a2f38';
  rr(ctx, w * 0.28, h * 0.34, w * 0.44, h * 0.16, 10);
  ctx.fill();
  ctx.strokeStyle = '#14141a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.36, w * 0.2, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = entry.accent;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.3, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d2733';
  rr(ctx, w / 2 - 13, h * 0.3 - 4, 26, 9, 4);
  ctx.fill();
  ctx.fillStyle = '#14141a';
  rr(ctx, w * 0.3, h * 0.44, w * 0.4, 7, 3);
  ctx.fill();
  drawTailDetails(ctx, entry, w, h * 0.62, braking);
}

/** Variant 2: boxy rally hatch with a roof scoop and mud flaps. */
function drawRally(ctx, entry, w, h, braking) {
  drawWheels(ctx, w, h, true);
  ctx.fillStyle = '#14141a';
  ctx.fillRect(w * 0.1, h * 0.78, 16, h * 0.14);
  ctx.fillRect(w * 0.84, h * 0.78, 16, h * 0.14);
  ctx.fillStyle = shade(entry.body, 0.72);
  rr(ctx, w * 0.1, h * 0.5, w * 0.8, h * 0.36, 8);
  ctx.fill();
  ctx.fillStyle = entry.body;
  rr(ctx, w * 0.12, h * 0.3, w * 0.76, h * 0.46, 8);
  ctx.fill();
  ctx.fillStyle = '#1d2733';
  rr(ctx, w * 0.2, h * 0.36, w * 0.6, h * 0.2, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  rr(ctx, w * 0.24, h * 0.38, w * 0.16, h * 0.15, 5);
  ctx.fill();
  ctx.fillStyle = shade(entry.body, 0.85);
  rr(ctx, w * 0.4, h * 0.2, w * 0.2, h * 0.1, 4);
  ctx.fill();
  ctx.fillStyle = entry.accent;
  ctx.fillRect(w * 0.12, h * 0.58, w * 0.76, 8);
  ctx.fillStyle = '#14141a';
  rr(ctx, w * 0.14, h * 0.24, w * 0.72, 8, 4);
  ctx.fill();
  drawTailDetails(ctx, entry, w, h * 0.66, braking);
}

/** Variant 3: vintage racer with a rounded tail and twin round lamps. */
function drawVintage(ctx, entry, w, h, braking) {
  drawWheels(ctx, w, h, false);
  ctx.fillStyle = shade(entry.body, 0.72);
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.68, w * 0.38, h * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = entry.body;
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.6, w * 0.37, h * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(entry.body, 1.2);
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.5, w * 0.3, h * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d2733';
  rr(ctx, w * 0.34, h * 0.3, w * 0.32, h * 0.16, 10);
  ctx.fill();
  ctx.fillStyle = entry.accent;
  ctx.fillRect(w * 0.47, h * 0.34, w * 0.06, h * 0.4);
  ctx.fillStyle = braking ? '#ff5a4e' : '#a3231b';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(w / 2 + side * w * 0.26, h * 0.62, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c8ccd4';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.fillStyle = '#f5f0e6';
  rr(ctx, w * 0.42, h * 0.7, w * 0.16, 22, 3);
  ctx.fill();
  ctx.fillStyle = '#20303c';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(entry.number), w / 2, h * 0.7 + 11);
}

const PAINTERS = [drawCoupe, drawRoadster, drawRally, drawVintage];

/**
 * Paint one car's sprite. `braking` lights the tail lamps bright; the renderer keeps both
 * versions per car and swaps them, which is how braking reads without sound.
 */
export function paintCar(entry, braking) {
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_W;
  canvas.height = SPRITE_H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(SPRITE_W / 2, SPRITE_H - 8, SPRITE_W * 0.42, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  PAINTERS[entry.variant % PAINTERS.length](ctx, entry, SPRITE_W, SPRITE_H, braking);
  return canvas;
}

/** Paint the normal and braking sprite for every grid entry, in grid order. */
export function paintAllCars(grid) {
  return grid.map((entry) => ({ entry, normal: paintCar(entry, false), braking: paintCar(entry, true) }));
}
