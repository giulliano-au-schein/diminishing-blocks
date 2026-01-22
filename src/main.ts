// Main entry point for Tetris game
// Initializes game engine, renderer, and input handling

import { GameEngine } from './core/GameEngine';
import { Renderer } from './render/Renderer';
import { KeyboardHandler } from './input/KeyboardHandler';
import { soundManager } from './audio/SoundManager';

class TetrisGame {
  private canvas: HTMLCanvasElement;
  private engine: GameEngine;
  private renderer: Renderer;
  private inputHandler: KeyboardHandler;
  private animationFrameId: number = 0;
  private isRunning: boolean = false;

  constructor() {
    // Get or create canvas
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.id = 'game-canvas';
      document.body.appendChild(this.canvas);
    }

    // Initialize game components
    this.engine = new GameEngine();
    this.renderer = new Renderer(this.canvas);
    this.inputHandler = new KeyboardHandler(this.engine);

    // Set up event listeners
    this.setupEventListeners();

    // Initial resize
    this.handleResize();
  }

  private setupEventListeners(): void {
    // Handle window resize
    window.addEventListener('resize', () => this.handleResize());

    // Handle game events
    this.engine.onEvent((event) => {
      switch (event.type) {
        case 'lineClear':
          const completedLines = this.engine.getBoard().getCompletedLines();
          this.renderer.triggerLineClear(completedLines);
          soundManager.playLineClear(event.lines);
          if (event.lines === 4) {
            // Tetris! Big screen shake
            this.renderer.triggerScreenShake(8, 300);
          } else if (event.lines >= 2) {
            // Multi-line clear
            this.renderer.triggerScreenShake(4, 150);
          }
          break;

        case 'hardDrop':
          this.renderer.triggerScreenShake(3, 100);
          soundManager.playHardDrop();
          break;

        case 'pieceLock':
          soundManager.playLock();
          break;

        case 'hold':
          soundManager.playHold();
          break;

        case 'gameOver':
          console.log(`Game Over! Final Score: ${event.finalScore}`);
          soundManager.playGameOver();
          break;

        case 'levelUp':
          console.log(`Level Up! Now at level ${event.level}`);
          soundManager.playLevelUp();
          break;
      }
    });

    // Handle restart on game over
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Enter' && this.engine.getState().gameState === 'gameover') {
        this.start();
      }
    });

    // Start button
    const startButton = document.getElementById('start-button');
    if (startButton) {
      startButton.addEventListener('click', () => this.start());
    }
  }

  private handleResize(): void {
    const container = this.canvas.parentElement || document.body;
    const width = Math.min(container.clientWidth, 800);
    const height = Math.min(container.clientHeight, 750);

    this.renderer.resize(width, height);
  }

  public start(): void {
    // Attach input handler
    this.inputHandler.attach();

    // Start game engine
    this.engine.start(1);

    // Start game loop
    if (!this.isRunning) {
      this.isRunning = true;
      this.gameLoop();
    }

    // Hide start screen if present
    const startScreen = document.getElementById('start-screen');
    if (startScreen) {
      startScreen.style.display = 'none';
    }
  }

  private gameLoop(): void {
    const loop = (currentTime: number) => {
      // Update input (DAS processing)
      this.inputHandler.update();

      // Update game engine
      this.engine.update(currentTime);

      // Render
      this.renderer.render(this.engine.getBoard(), this.engine.getState());

      // Continue loop
      this.animationFrameId = requestAnimationFrame(loop);
    };

    this.animationFrameId = requestAnimationFrame(loop);
  }

  public stop(): void {
    this.isRunning = false;
    cancelAnimationFrame(this.animationFrameId);
    this.inputHandler.detach();
  }
}

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const game = new TetrisGame();

  // Expose to window for debugging
  (window as unknown as { tetris: TetrisGame }).tetris = game;
});

// Export for potential external access
export { TetrisGame };
