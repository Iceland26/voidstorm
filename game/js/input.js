// VOIDSTORM input: keyboard + mouse state, sampled once per frame so every
// control answers in the same frame it is pressed. Mouse coordinates are mapped
// into the 1280x800 logical arena from the canvas's on-screen rectangle.

import { VIEW_W, VIEW_H } from './state.js';

export const keys = new Set();
export const mouse = { x: VIEW_W / 2, y: VIEW_H / 2 - 160, down: false, rightDown: false };
export const pressed = new Set(); // edge-triggered keys, consumed by the loop

const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

export function installInput(canvas) {
  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS.includes(event.code) || event.code === 'Space') event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * VIEW_W;
    mouse.y = ((event.clientY - rect.top) / rect.height) * VIEW_H;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) mouse.down = true;
    if (event.button === 2) mouse.rightDown = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) mouse.down = false;
    if (event.button === 2) mouse.rightDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

/** True once for the frame in which the key went down. */
export function wasPressed(code) {
  return pressed.has(code);
}

export function consumePressed() {
  pressed.clear();
}

/** Normalised 8-way movement vector from WASD / arrow keys. */
export function moveVector() {
  let x = 0;
  let y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

/** Hold-to-fire: left mouse button or Space. */
export function firing() {
  return mouse.down || keys.has('Space');
}

/** Nova bomb: right mouse button or either Shift key, edge-triggered. */
export function novaPressed() {
  return wasPressed('ShiftLeft') || wasPressed('ShiftRight') || mouse.rightDown;
}
