// Main entry point for Tetris game
// Initializes game engine, renderer, input handling, and AI commentary

import { GameEngine } from './core/GameEngine';
import { Renderer } from './render/Renderer';
import { KeyboardHandler } from './input/KeyboardHandler';
import { soundManager } from './audio/SoundManager';
import { getCommentaryManager, CommentaryManager } from './commentary/CommentaryManager';

class TetrisGame {
  private canvas: HTMLCanvasElement;
  private engine: GameEngine;
  private renderer: Renderer;
  private inputHandler: KeyboardHandler;
  private commentary: CommentaryManager;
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

    // Initialize AI commentary system
    this.commentary = getCommentaryManager({
      enabled: true,
      minInterval: 3500, // 3.5 seconds between comments
    });

    // Load API key from localStorage if available
    const savedApiKey = localStorage.getItem('anthropic_api_key');
    if (savedApiKey) {
      this.commentary.setApiKey(savedApiKey);
    }

    // Set up event listeners
    this.setupEventListeners();

    // Initial resize
    this.handleResize();

    // Set up API key input handler
    this.setupApiKeyInput();
  }

  private setupApiKeyInput(): void {
    const apiKeyInput = document.getElementById('api-key-input') as HTMLInputElement;
    const saveButton = document.getElementById('save-api-key');
    const statusEl = document.getElementById('api-status');

    if (saveButton && apiKeyInput) {
      // Load saved key into input
      const savedKey = localStorage.getItem('anthropic_api_key');
      if (savedKey) {
        apiKeyInput.value = savedKey;
        if (statusEl) {
          statusEl.textContent = 'API key loaded';
          statusEl.className = 'api-status success';
        }
      }

      saveButton.addEventListener('click', () => {
        const apiKey = apiKeyInput.value.trim();
        if (apiKey) {
          localStorage.setItem('anthropic_api_key', apiKey);
          this.commentary.setApiKey(apiKey);
          if (statusEl) {
            statusEl.textContent = 'API key saved! AI commentary enabled.';
            statusEl.className = 'api-status success';
          }
        } else {
          localStorage.removeItem('anthropic_api_key');
          this.commentary.setApiKey('');
          if (statusEl) {
            statusEl.textContent = 'Using fallback commentary (no API key)';
            statusEl.className = 'api-status warning';
          }
        }
      });
    }

    // Commentary toggle
    const commentaryToggle = document.getElementById('commentary-toggle') as HTMLInputElement;
    if (commentaryToggle) {
      commentaryToggle.checked = true;
      commentaryToggle.addEventListener('change', () => {
        this.commentary.setEnabled(commentaryToggle.checked);
      });
    }
  }

  private setupEventListeners(): void {
    // Handle window resize
    window.addEventListener('resize', () => this.handleResize());

    // Handle game events
    this.engine.onEvent((event) => {
      // Update commentary context
      const state = this.engine.getState();
      this.commentary.updateContext({
        score: state.score,
        level: state.level,
        lines: state.lines,
        combo: state.combo,
      });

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
          // Trigger commentary for line clears
          this.commentary.handleGameEvent(event);
          break;

        case 'hardDrop':
          this.renderer.triggerScreenShake(3, 100);
          soundManager.playHardDrop();
          // Trigger commentary for hard drops
          this.commentary.handleGameEvent(event);
          break;

        case 'pieceLock':
          soundManager.playLock();
          break;

        case 'hold':
          soundManager.playHold();
          // Trigger commentary for hold
          this.commentary.handleGameEvent(event);
          break;

        case 'gameOver':
          console.log(`Game Over! Final Score: ${event.finalScore}`);
          soundManager.playGameOver();
          // Always comment on game over
          this.commentary.handleGameEvent(event);
          break;

        case 'levelUp':
          console.log(`Level Up! Now at level ${event.level}`);
          soundManager.playLevelUp();
          // Trigger commentary for level up
          this.commentary.handleGameEvent(event);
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
    this.commentary.stop();
  }

  // Public method to set API key programmatically
  public setApiKey(apiKey: string): void {
    this.commentary.setApiKey(apiKey);
    localStorage.setItem('anthropic_api_key', apiKey);
  }
}

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const game = new TetrisGame();

  // Expose to window for debugging and API key setting
  (window as unknown as { tetris: TetrisGame }).tetris = game;
});

// Export for potential external access
export { TetrisGame };
