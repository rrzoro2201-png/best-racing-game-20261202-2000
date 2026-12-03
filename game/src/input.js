// Input: arrow keys and WASD for driving, Space for the handbrake, Enter to start, and mouse
// clicks on the canvas buttons. Exposes a plain snapshot the physics step consumes each frame.

const keys = new Set();
let mouse = { x: -1, y: -1, clicked: false };

/** Attach keyboard and mouse listeners to the canvas and window. */
export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.clicked = true;
  });
  canvas.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    const p = toCanvas(t);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.clicked = true;
  }, { passive: true });
}

/** Driving snapshot: steer -1..1, throttle, brake, handbrake. */
export function readDriving() {
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  return {
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    throttle: keys.has('ArrowUp') || keys.has('KeyW'),
    brake: keys.has('ArrowDown') || keys.has('KeyS'),
    handbrake: keys.has('Space'),
  };
}

/** True while Enter is held (start / restart shortcut). */
export function enterPressed() {
  return keys.has('Enter');
}

/** Current mouse position in canvas pixels, for button hover. */
export function mousePos() {
  return { x: mouse.x, y: mouse.y };
}

/** Consume a pending click: returns its position once, then null. */
export function takeClick() {
  if (!mouse.clicked) return null;
  mouse.clicked = false;
  return { x: mouse.x, y: mouse.y };
}

/** True when point (x, y) lies inside a button rect. */
export function inside(point, rect) {
  return point && point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}
