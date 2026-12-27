import { PLAYGAMA } from './platform';

export interface InputHandler {
  /** `lift` is true for touch: the tool tip is drawn above the finger. */
  down(x: number, y: number, lift: boolean): void;
  move(x: number, y: number, lift: boolean): void;
  up(): void;
  selectTool(index: number): void;
  confirm(): void;
  /** Arrow keys while a panel is open. */
  navigate(dx: number, dy: number): void;
  cancel(): void;
}

/** Pointer (touch + mouse) and keyboard input. Only the first finger drives the tool. */
export class Input {
  readonly keys = new Set<string>();
  /** Nothing reacts until the game is ready and while YouTube keeps it paused. */
  private paused = true;
  /** Game pixels in one CSS pixel. */
  scale = 1;
  private pointerId: number | null = null;

  setPaused(paused: boolean) {
    this.paused = paused;
    // The release may never arrive during a pause, and then no other finger would work.
    this.pointerId = null;
    this.keys.clear();
  }

  constructor(canvas: HTMLCanvasElement, handler: InputHandler) {
    const isTouch = (e: PointerEvent) => e.pointerType === 'touch';

    canvas.addEventListener('pointerdown', (e) => {
      if (this.paused || this.pointerId !== null || e.button !== 0) return;
      this.pointerId = e.pointerId;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // The pointer may already be gone; events still reach the canvas without capture.
      }
      handler.down(e.clientX * this.scale, e.clientY * this.scale, isTouch(e));
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.paused) return;
      if (this.pointerId === null ? isTouch(e) : e.pointerId !== this.pointerId) return;
      handler.move(e.clientX * this.scale, e.clientY * this.scale, isTouch(e));
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.pointerId) return;
      this.pointerId = null;
      handler.up();
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      if (e.repeat || this.paused) return;
      this.keys.add(e.code);
      if (/^(Digit|Numpad)[1-9]$/.test(e.code)) handler.selectTool(Number(e.code.slice(-1)) - 1);
      // Playgama leaves Esc to the browser: it ends the full screen.
      if (e.code === 'Escape' && !PLAYGAMA) handler.cancel();
      if (e.code.startsWith('Arrow')) {
        handler.navigate(Number(e.code === 'ArrowRight') - Number(e.code === 'ArrowLeft'), Number(e.code === 'ArrowDown') - Number(e.code === 'ArrowUp'));
      }
      if (e.code === 'Space' || e.code === 'Enter') handler.confirm();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }
}
