// Keyboard and mouse: WASD to walk, mouse look under pointer lock, clicks to mine and use,
// 1 and 2 to switch between planting and building, and pause on a lost lock.

const SENSITIVITY = 0.0022;

export class Controls {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.keys = new Set();
    this.locked = false;
    this.bind();
  }

  bind() {
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());

    document.addEventListener('mousemove', (event) => {
      if (!this.locked || this.game.state !== 'playing') return;
      const player = this.game.player;
      player.yaw -= event.movementX * SENSITIVITY;
      player.pitch -= event.movementY * SENSITIVITY;
      const limit = Math.PI / 2 - 0.02;
      player.pitch = Math.max(-limit, Math.min(limit, player.pitch));
    });

    this.canvas.addEventListener('mousedown', (event) => {
      if (this.game.state !== 'playing') return;
      if (!this.locked) {
        this.lock();
        return;
      }
      if (event.button === 0) this.game.mine();
      else if (event.button === 2) this.game.use();
    });

    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());

    this.canvas.addEventListener('wheel', (event) => {
      if (this.game.state !== 'playing') return;
      event.preventDefault();
      this.game.toggleMode();
    }, { passive: false });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked && this.game.state === 'playing') this.game.pause();
    });

    this.canvas.addEventListener('click', () => {
      if (this.game.state === 'playing' && !this.locked) this.lock();
    });
  }

  onKeyDown(event) {
    const game = this.game;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      if (game.state === 'playing') event.preventDefault();
    }
    this.keys.add(event.code);

    if (event.code === 'Digit1') game.setMode('plant');
    else if (event.code === 'Digit2') game.setMode('build');
    else if (event.code === 'KeyP' || event.code === 'Escape') game.togglePause();
    else if (event.code === 'KeyR' && (game.state === 'won' || game.state === 'lost')) game.restart();
    else if (event.code === 'Enter' && game.state === 'title') game.start();
  }

  wish() {
    const k = this.keys;
    const forward = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const strafe = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    return {
      forward,
      strafe,
      jump: k.has('Space'),
      sprint: k.has('ShiftLeft') || k.has('ShiftRight'),
    };
  }

  lock() {
    if (document.pointerLockElement === this.canvas) return;
    try {
      const request = this.canvas.requestPointerLock();
      if (request && typeof request.catch === 'function') request.catch(() => {});
    } catch {
      // Pointer lock is a bonus; the game still runs with the keyboard.
    }
  }

  unlock() {
    if (document.pointerLockElement === this.canvas) {
      try {
        document.exitPointerLock();
      } catch {
        // nothing to release
      }
    }
  }
}
