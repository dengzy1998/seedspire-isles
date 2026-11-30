// Keyboard, mouse and pointer lock: WASD walks, Space hops, Shift runs, the mouse looks, left click
// mines and right click places, 1 to 3 pick a hotbar slot. One-shot presses are handed to the loop
// and cleared, so a single click can never break two blocks.

const WALK_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export function createControls(canvas) {
  const held = new Set();
  const look = { dx: 0, dy: 0 };
  const pressed = { pause: false, slot: -1 };
  let mineQueued = false;
  let placeQueued = false;

  function onKeyDown(event) {
    if (event.repeat) {
      if (WALK_KEYS.has(event.code)) event.preventDefault();
      return;
    }
    if (/^Digit[1-3]$/.test(event.code)) pressed.slot = Number(event.code.slice(5)) - 1;
    if (event.code === 'Escape' || event.code === 'KeyP') pressed.pause = true;
    held.add(event.code);
    if (WALK_KEYS.has(event.code)) event.preventDefault();
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseMove(event) {
    if (document.pointerLockElement !== canvas) return;
    look.dx += event.movementX;
    look.dy += event.movementY;
  }

  function onMouseDown(event) {
    if (document.pointerLockElement !== canvas) return;
    event.preventDefault();
    if (event.button === 0) mineQueued = true;
    if (event.button === 2) placeQueued = true;
  }

  function onWheel(event) {
    if (document.pointerLockElement !== canvas) return;
    pressed.slot = (Number(document.querySelector('.slot.active')?.dataset.slot ?? 0) + (event.deltaY > 0 ? 1 : 2)) % 3;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => held.clear());
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mousedown', onMouseDown);
  document.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('wheel', onWheel, { passive: true });

  function lock() {
    if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
  }

  function unlock() {
    if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  }

  function isLocked() {
    return document.pointerLockElement === canvas;
  }

  /** Take this frame's look movement in pixels. */
  function takeLook() {
    const taken = { dx: look.dx, dy: look.dy };
    look.dx = 0;
    look.dy = 0;
    return taken;
  }

  /** Take this frame's intent. Clicks and slot presses are cleared as they are read. */
  function sample() {
    const forward = (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0) - (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0);
    const strafe = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0);
    const intent = {
      forward,
      strafe,
      jump: held.has('Space'),
      sprint: held.has('ShiftLeft') || held.has('ShiftRight'),
      mine: mineQueued,
      place: placeQueued,
      slot: pressed.slot,
      pause: pressed.pause,
    };
    mineQueued = false;
    placeQueued = false;
    pressed.slot = -1;
    pressed.pause = false;
    return intent;
  }

  return { sample, takeLook, lock, unlock, isLocked };
}
