/**
 * Keyboard, mouse (pointer lock) and gamepad merged into one intent per frame.
 * Adapted from Island's player/Input.ts (MIT, github.com/starknightt/island). No jump in this game.
 */
export type Intent = {
  /** move relative to the camera: x right, y forward, length ≤ 1 */
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  run: boolean;
  /** Space (or a gamepad's top face button) went down this frame */
  jump: boolean;
  zoom: number;
};

export type ScriptedIntent = { secondsLeft: number; intent: Partial<Intent> };

const DEADZONE = 0.15;
const deadzone = (v: number) => (Math.abs(v) < DEADZONE ? 0 : (v - Math.sign(v) * DEADZONE) / (1 - DEADZONE));

export class Input {
  private keys = new Set<string>();
  private downThisFrame = new Set<string>();
  private pressedSinceRead = new Set<string>();
  private mouseDX = 0;
  private mouseDY = 0;
  private wheel = 0;
  private locked = false;
  sensitivity = 0.0022;
  /** harness control: overrides the devices while secondsLeft > 0 */
  scripted: ScriptedIntent | null = null;
  private readonly abort = new AbortController();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    allowPointerLock: boolean,
  ) {
    const signal = this.abort.signal;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressedSinceRead.add(e.code);
      if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    }, { signal });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), { signal });
    window.addEventListener('blur', () => this.keys.clear(), { signal });
    canvas.addEventListener('click', () => {
      if (allowPointerLock && document.pointerLockElement !== canvas) void canvas.requestPointerLock?.();
    }, { signal });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
    }, { signal });
    window.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    }, { signal });
    window.addEventListener('wheel', (e) => {
      this.wheel += Math.sign(e.deltaY);
    }, { passive: true, signal });
  }

  /** a key went down during the last frame (valid after read()) */
  hit(code: string): boolean {
    return this.downThisFrame.has(code);
  }

  read(dt: number): Intent {
    const k = (c: string) => this.keys.has(c);
    let moveX = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
    let moveY = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
    let lookX = this.mouseDX * this.sensitivity;
    let lookY = this.mouseDY * this.sensitivity;
    let run = k('ShiftLeft') || k('ShiftRight');
    let padJump = false;
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad?.connected) continue;
      moveX += deadzone(pad.axes[0] ?? 0);
      moveY -= deadzone(pad.axes[1] ?? 0);
      lookX += deadzone(pad.axes[2] ?? 0) * 2.6 * dt;
      lookY += deadzone(pad.axes[3] ?? 0) * 2.0 * dt;
      if (pad.buttons[10]?.pressed || pad.buttons[1]?.pressed) run = true;
      if (pad.buttons[0]?.pressed) this.pressedSinceRead.add('KeyE');
      if (pad.buttons[3]?.pressed) padJump = true;
    }
    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }
    this.downThisFrame = new Set(this.pressedSinceRead);
    this.pressedSinceRead.clear();
    const intent: Intent = { moveX, moveY, lookX, lookY, run, jump: padJump || this.downThisFrame.has('Space'), zoom: this.wheel };
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
    if (this.scripted) {
      Object.assign(intent, this.scripted.intent);
      this.scripted.secondsLeft -= dt;
      if (this.scripted.secondsLeft <= 0) this.scripted = null;
    }
    return intent;
  }

  dispose() {
    this.abort.abort();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }
}
