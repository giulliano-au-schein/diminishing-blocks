// Keyboard input handler with DAS (Delayed Auto Shift)
// Provides responsive controls with auto-repeat for held keys

import { GameEngine } from '../core/GameEngine';

export interface KeyBindings {
  moveLeft: string[];
  moveRight: string[];
  softDrop: string[];
  hardDrop: string[];
  rotateClockwise: string[];
  rotateCounterClockwise: string[];
  hold: string[];
  pause: string[];
}

const DEFAULT_BINDINGS: KeyBindings = {
  moveLeft: ['ArrowLeft', 'KeyA'],
  moveRight: ['ArrowRight', 'KeyD'],
  softDrop: ['ArrowDown', 'KeyS'],
  hardDrop: ['Space'],
  rotateClockwise: ['ArrowUp', 'KeyX'],
  rotateCounterClockwise: ['KeyZ', 'ControlLeft', 'ControlRight'],
  hold: ['KeyC', 'ShiftLeft', 'ShiftRight'],
  pause: ['Escape', 'KeyP'],
};

// DAS settings (in milliseconds)
const DAS_DELAY = 170;  // Initial delay before auto-repeat
const DAS_INTERVAL = 50; // Interval between auto-repeats (ARR)

type Action = 'moveLeft' | 'moveRight' | 'softDrop';

export class KeyboardHandler {
  private engine: GameEngine;
  private bindings: KeyBindings;
  private keysPressed: Set<string> = new Set();

  // DAS state for each repeatable action
  private dasState: Map<Action, { startTime: number; lastRepeat: number }> = new Map();
  private boundHandleKeyDown: (e: KeyboardEvent) => void;
  private boundHandleKeyUp: (e: KeyboardEvent) => void;

  constructor(engine: GameEngine, bindings: KeyBindings = DEFAULT_BINDINGS) {
    this.engine = engine;
    this.bindings = bindings;

    this.boundHandleKeyDown = this.handleKeyDown.bind(this);
    this.boundHandleKeyUp = this.handleKeyUp.bind(this);
  }

  public attach(): void {
    window.addEventListener('keydown', this.boundHandleKeyDown);
    window.addEventListener('keyup', this.boundHandleKeyUp);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.boundHandleKeyDown);
    window.removeEventListener('keyup', this.boundHandleKeyUp);
  }

  private getAction(code: string): keyof KeyBindings | null {
    for (const [action, keys] of Object.entries(this.bindings)) {
      if (keys.includes(code)) {
        return action as keyof KeyBindings;
      }
    }
    return null;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    // Prevent default for game keys
    const action = this.getAction(e.code);
    if (action) {
      e.preventDefault();
    }

    // Ignore if key is already pressed (avoid key repeat from OS)
    if (this.keysPressed.has(e.code)) {
      return;
    }

    this.keysPressed.add(e.code);

    if (!action) return;

    const now = performance.now();

    switch (action) {
      case 'moveLeft':
        this.engine.moveLeft();
        this.dasState.set('moveLeft', { startTime: now, lastRepeat: now });
        break;

      case 'moveRight':
        this.engine.moveRight();
        this.dasState.set('moveRight', { startTime: now, lastRepeat: now });
        break;

      case 'softDrop':
        this.engine.softDrop();
        this.dasState.set('softDrop', { startTime: now, lastRepeat: now });
        break;

      case 'hardDrop':
        this.engine.hardDrop();
        break;

      case 'rotateClockwise':
        this.engine.rotateClockwise();
        break;

      case 'rotateCounterClockwise':
        this.engine.rotateCounterClockwise();
        break;

      case 'hold':
        this.engine.hold();
        break;

      case 'pause':
        this.engine.togglePause();
        break;
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysPressed.delete(e.code);

    const action = this.getAction(e.code);
    if (action && (action === 'moveLeft' || action === 'moveRight' || action === 'softDrop')) {
      this.dasState.delete(action);
    }
  }

  // Call this in the game loop to process DAS
  public update(): void {
    const now = performance.now();

    for (const [action, state] of this.dasState.entries()) {
      const elapsed = now - state.startTime;

      if (elapsed >= DAS_DELAY) {
        // We're in auto-repeat mode
        const timeSinceLastRepeat = now - state.lastRepeat;

        if (timeSinceLastRepeat >= DAS_INTERVAL) {
          // Perform the action
          switch (action) {
            case 'moveLeft':
              this.engine.moveLeft();
              break;
            case 'moveRight':
              this.engine.moveRight();
              break;
            case 'softDrop':
              this.engine.softDrop();
              break;
          }
          state.lastRepeat = now;
        }
      }
    }
  }

  public isKeyPressed(code: string): boolean {
    return this.keysPressed.has(code);
  }
}
