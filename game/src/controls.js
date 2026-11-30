const MOVE_KEYS = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

/** Keyboard state, pointer lock, mouse look and the two click actions. */
export class Controls {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.keys = new Set();
    this.locked = false;
    this.sensitivity = 0.0022;
    this.enabled = true;

    this.onKeyDown = (event) => {
      if (MOVE_KEYS[event.code]) this.keys.add(MOVE_KEYS[event.code]);
      if (event.code === 'Space') {
        this.keys.add('jump');
        if (this.locked) event.preventDefault();
      }
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.keys.add('sprint');
      if (event.code === 'KeyP') this.game.togglePause();
      if (event.code === 'Escape' && this.game.state === 'playing' && !this.locked) this.game.pause();
      if (event.code === 'KeyR' && this.game.state === 'over') this.game.start();
      if (event.code === 'Enter' && this.game.state === 'title') this.game.start();
    };

    this.onKeyUp = (event) => {
      if (MOVE_KEYS[event.code]) this.keys.delete(MOVE_KEYS[event.code]);
      if (event.code === 'Space') this.keys.delete('jump');
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.keys.delete('sprint');
    };

    this.onMouseMove = (event) => {
      if (!this.locked) return;
      this.game.player.look(event.movementX * this.sensitivity, event.movementY * this.sensitivity);
    };

    this.onMouseDown = (event) => {
      if (!this.locked || this.game.state !== 'playing') return;
      event.preventDefault();
      this.game.interact(event.button === 0 ? 'left' : 'right');
    };

    this.onLockChange = () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked && this.game.state === 'playing' && this.enabled) this.game.pause();
    };

    document.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mousedown', this.onMouseDown);
    document.addEventListener('pointerlockchange', this.onLockChange);
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('click', () => {
      if (this.enabled && this.game.state === 'playing' && !this.locked) this.lock();
    });
  }

  lock() {
    if (!this.enabled) return;
    try {
      const request = this.canvas.requestPointerLock();
      if (request && typeof request.catch === 'function') request.catch(() => {});
    } catch {
      // Pointer lock can be refused (for example in a headless screenshot run); the game still plays.
    }
  }

  unlock() {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  input() {
    return {
      forward: this.keys.has('forward'),
      back: this.keys.has('back'),
      left: this.keys.has('left'),
      right: this.keys.has('right'),
      jump: this.keys.has('jump'),
      sprint: this.keys.has('sprint'),
    };
  }

  clear() {
    this.keys.clear();
  }
}
