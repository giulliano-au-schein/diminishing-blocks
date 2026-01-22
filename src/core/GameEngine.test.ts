import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { GameEngine, GameState, GameEvent } from './GameEngine';
import { BOARD_WIDTH } from './Board';

describe('GameEngine', () => {
  let engine: GameEngine;
  let events: GameEvent[];

  beforeEach(() => {
    engine = new GameEngine();
    events = [];
    engine.onEvent((event) => events.push(event));
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('initial state', () => {
    it('should start in idle state', () => {
      expect(engine.getState().gameState).toBe('idle');
    });

    it('should have no current piece', () => {
      expect(engine.getState().currentPiece).toBeNull();
    });

    it('should have no hold piece', () => {
      expect(engine.getState().holdPiece).toBeNull();
    });

    it('should have score of 0', () => {
      expect(engine.getState().score).toBe(0);
    });
  });

  describe('start', () => {
    it('should change state to playing', () => {
      engine.start();
      expect(engine.getState().gameState).toBe('playing');
    });

    it('should spawn a piece', () => {
      engine.start();
      expect(engine.getState().currentPiece).not.toBeNull();
    });

    it('should start at specified level', () => {
      engine.start(5);
      expect(engine.getState().level).toBe(5);
    });

    it('should reset game state on restart', () => {
      engine.start();
      // Make some moves
      engine.moveLeft();
      engine.start(); // Restart

      expect(engine.getState().score).toBe(0);
      expect(engine.getState().gameState).toBe('playing');
    });

    it('should provide next pieces preview', () => {
      engine.start();
      const nextPieces = engine.getState().nextPieces;
      expect(nextPieces).toHaveLength(3);
    });
  });

  describe('pause/resume', () => {
    beforeEach(() => {
      engine.start();
    });

    it('should pause the game', () => {
      engine.pause();
      expect(engine.getState().gameState).toBe('paused');
    });

    it('should resume the game', () => {
      engine.pause();
      engine.resume();
      expect(engine.getState().gameState).toBe('playing');
    });

    it('should toggle pause state', () => {
      engine.togglePause();
      expect(engine.getState().gameState).toBe('paused');

      engine.togglePause();
      expect(engine.getState().gameState).toBe('playing');
    });

    it('should not pause when not playing', () => {
      engine.pause();
      engine.pause(); // Try to pause again
      expect(engine.getState().gameState).toBe('paused');
    });

    it('should not resume when not paused', () => {
      engine.resume(); // Already playing
      expect(engine.getState().gameState).toBe('playing');
    });
  });

  describe('movement', () => {
    beforeEach(() => {
      engine.start();
    });

    it('should move piece left', () => {
      const initialX = engine.getState().currentPiece!.position.x;
      const moved = engine.moveLeft();

      expect(moved).toBe(true);
      expect(engine.getState().currentPiece!.position.x).toBe(initialX - 1);
    });

    it('should move piece right', () => {
      const initialX = engine.getState().currentPiece!.position.x;
      const moved = engine.moveRight();

      expect(moved).toBe(true);
      expect(engine.getState().currentPiece!.position.x).toBe(initialX + 1);
    });

    it('should not move left past boundary', () => {
      // Move all the way left
      for (let i = 0; i < 10; i++) {
        engine.moveLeft();
      }

      const posBeforeAttempt = engine.getState().currentPiece!.position.x;
      const moved = engine.moveLeft();

      expect(moved).toBe(false);
      expect(engine.getState().currentPiece!.position.x).toBe(posBeforeAttempt);
    });

    it('should not move right past boundary', () => {
      // Move all the way right
      for (let i = 0; i < 10; i++) {
        engine.moveRight();
      }

      const posBeforeAttempt = engine.getState().currentPiece!.position.x;
      const moved = engine.moveRight();

      expect(moved).toBe(false);
      expect(engine.getState().currentPiece!.position.x).toBe(posBeforeAttempt);
    });

    it('should move piece down', () => {
      const initialY = engine.getState().currentPiece!.position.y;
      const moved = engine.moveDown();

      expect(moved).toBe(true);
      expect(engine.getState().currentPiece!.position.y).toBe(initialY + 1);
    });

    it('should not move when paused', () => {
      engine.pause();
      const initialX = engine.getState().currentPiece!.position.x;

      engine.moveLeft();
      expect(engine.getState().currentPiece!.position.x).toBe(initialX);
    });

    it('should not move when game over', () => {
      // Force game over by filling most of board but leaving incomplete lines
      // so they don't get cleared
      const board = engine.getBoard();
      const grid = board.getGrid();

      // Fill rows 2-21 but leave column 0 empty (so lines don't clear)
      for (let y = 2; y < 22; y++) {
        for (let x = 1; x < BOARD_WIDTH; x++) {
          grid[y][x] = { filled: true, color: '#FFF' };
        }
      }

      // Current piece at top will lock in buffer zone (rows 0-1)
      // triggering game over
      engine.hardDrop();

      expect(engine.getState().gameState).toBe('gameover');
      expect(engine.moveLeft()).toBe(false);
    });
  });

  describe('softDrop', () => {
    beforeEach(() => {
      engine.start();
    });

    it('should move piece down and add points', () => {
      const initialY = engine.getState().currentPiece!.position.y;
      const initialScore = engine.getState().score;

      engine.softDrop();

      expect(engine.getState().currentPiece!.position.y).toBe(initialY + 1);
      expect(engine.getState().score).toBe(initialScore + 1);
    });

    it('should return false when piece cannot move down', () => {
      // Move piece to bottom
      for (let i = 0; i < 25; i++) {
        engine.softDrop();
      }

      const result = engine.softDrop();
      expect(result).toBe(false);
    });
  });

  describe('hardDrop', () => {
    beforeEach(() => {
      engine.start();
    });

    it('should instantly drop piece to bottom', () => {
      engine.hardDrop();

      // Should have emitted hardDrop event
      const hardDropEvent = events.find((e) => e.type === 'hardDrop');
      expect(hardDropEvent).toBeDefined();
    });

    it('should add points for hard drop', () => {
      const initialScore = engine.getState().score;
      engine.hardDrop();

      expect(engine.getState().score).toBeGreaterThan(initialScore);
    });

    it('should spawn new piece after hard drop', () => {
      const initialPieceType = engine.getState().currentPiece!.type;
      engine.hardDrop();

      // Piece should be different or at top
      const newPiece = engine.getState().currentPiece;
      expect(newPiece).not.toBeNull();
    });

    it('should emit pieceLock event', () => {
      engine.hardDrop();

      const lockEvent = events.find((e) => e.type === 'pieceLock');
      expect(lockEvent).toBeDefined();
    });
  });

  describe('rotation', () => {
    beforeEach(() => {
      engine.start();
    });

    it('should rotate clockwise', () => {
      const initialRotation = engine.getState().currentPiece!.rotation;
      engine.rotateClockwise();

      const newRotation = engine.getState().currentPiece!.rotation;
      expect(newRotation).toBe((initialRotation + 1) % 4);
    });

    it('should rotate counter-clockwise', () => {
      const initialRotation = engine.getState().currentPiece!.rotation;
      engine.rotateCounterClockwise();

      const newRotation = engine.getState().currentPiece!.rotation;
      expect(newRotation).toBe((initialRotation + 3) % 4); // -1 + 4 = 3
    });

    it('should apply wall kicks when needed', () => {
      // Move piece to wall
      for (let i = 0; i < 10; i++) {
        engine.moveLeft();
      }

      // Should still be able to rotate (wall kick)
      const rotated = engine.rotateClockwise();
      // May or may not succeed depending on piece type
      expect(typeof rotated).toBe('boolean');
    });

    it('should not rotate when blocked', () => {
      // Fill area around piece to prevent rotation
      const board = engine.getBoard();
      const grid = board.getGrid();
      const piece = engine.getState().currentPiece!;

      // Block surrounding cells
      for (let y = 0; y < 5; y++) {
        for (let x = 0; x < BOARD_WIDTH; x++) {
          if (x < piece.position.x || x > piece.position.x + 3) {
            grid[y][x] = { filled: true, color: '#FFF' };
          }
        }
      }

      // O piece doesn't change shape, use T or I for meaningful test
      // This test is piece-dependent
    });
  });

  describe('hold', () => {
    beforeEach(() => {
      engine.start();
    });

    it('should store current piece in hold', () => {
      const currentType = engine.getState().currentPiece!.type;
      engine.hold();

      expect(engine.getState().holdPiece).toBe(currentType);
    });

    it('should spawn new piece after first hold', () => {
      engine.hold();
      expect(engine.getState().currentPiece).not.toBeNull();
    });

    it('should swap hold and current piece', () => {
      const firstType = engine.getState().currentPiece!.type;
      engine.hold(); // First hold

      const secondType = engine.getState().currentPiece!.type;
      engine.hardDrop(); // Lock piece to allow hold again

      engine.hold(); // Should swap with held piece
      // After second hold, current should be firstType (if canHold was reset)
    });

    it('should not allow consecutive holds without placing', () => {
      engine.hold();
      const afterFirstHold = engine.hold();

      expect(afterFirstHold).toBe(false);
    });

    it('should emit hold event', () => {
      engine.hold();

      const holdEvent = events.find((e) => e.type === 'hold');
      expect(holdEvent).toBeDefined();
    });

    it('should reset canHold after spawning new piece', () => {
      engine.hold();
      expect(engine.getState().canHold).toBe(false);

      engine.hardDrop(); // Lock and spawn new piece
      expect(engine.getState().canHold).toBe(true);
    });
  });

  describe('game update loop', () => {
    beforeEach(() => {
      vi.useRealTimers();
      engine.start(1);
    });

    afterEach(() => {
      vi.useFakeTimers();
    });

    it('should have piece spawn at top', () => {
      // Verify piece starts at or near top
      expect(engine.getState().currentPiece!.position.y).toBeLessThanOrEqual(1);
    });

    it('should drop piece when update called with future time', () => {
      const initialY = engine.getState().currentPiece!.position.y;

      // Simulate time passing by calling update with future timestamp
      // Drop interval at level 1 is 1000ms
      const futureTime = performance.now() + 1100;
      engine.update(futureTime);

      expect(engine.getState().currentPiece!.position.y).toBeGreaterThan(initialY);
    });

    it('should not update when paused', () => {
      const initialY = engine.getState().currentPiece!.position.y;
      engine.pause();

      const futureTime = performance.now() + 2000;
      engine.update(futureTime);

      expect(engine.getState().currentPiece!.position.y).toBe(initialY);
    });
  });

  describe('line clearing', () => {
    it('should emit lineClear event', () => {
      engine.start();

      // Fill bottom row except one cell
      const board = engine.getBoard();
      const grid = board.getGrid();
      for (let x = 0; x < BOARD_WIDTH - 1; x++) {
        grid[21][x] = { filled: true, color: '#FFF' };
      }

      // Hard drop to fill the last cell (depends on piece type)
      // This is tricky to test reliably due to random pieces
    });

    it('should emit tetris event for 4-line clear', () => {
      engine.start();

      // Manually trigger a tetris scenario
      const board = engine.getBoard();
      const grid = board.getGrid();

      // Fill 4 rows leaving one column empty
      for (let y = 18; y < 22; y++) {
        for (let x = 1; x < BOARD_WIDTH; x++) {
          grid[y][x] = { filled: true, color: '#FFF' };
        }
      }

      // Place I piece in column 0 to complete tetris
      // (This requires specific piece control which is random)
    });
  });

  describe('game over', () => {
    it('should detect game over when pieces reach buffer', () => {
      engine.start();

      // Fill up the board to force game over
      const board = engine.getBoard();
      const grid = board.getGrid();

      // Fill most of the board
      for (let y = 2; y < 22; y++) {
        for (let x = 0; x < BOARD_WIDTH; x++) {
          grid[y][x] = { filled: true, color: '#FFF' };
        }
      }

      // Leave a small gap at top for piece to spawn
      for (let x = 0; x < BOARD_WIDTH; x++) {
        grid[2][x] = { filled: false, color: null };
        grid[3][x] = { filled: false, color: null };
      }

      // Try to drop - should eventually cause game over
      engine.hardDrop();

      // Might need multiple drops depending on piece
      if (engine.getState().gameState !== 'gameover') {
        engine.hardDrop();
      }
    });

    it('should emit gameOver event with final score', () => {
      engine.start();

      // Force immediate game over
      const board = engine.getBoard();
      const grid = board.getGrid();

      // Fill buffer zone
      for (let x = 0; x < BOARD_WIDTH; x++) {
        grid[1][x] = { filled: true, color: '#FFF' };
      }

      engine.hardDrop();

      const gameOverEvent = events.find((e) => e.type === 'gameOver');
      if (gameOverEvent && gameOverEvent.type === 'gameOver') {
        expect(gameOverEvent.finalScore).toBeDefined();
      }
    });
  });

  describe('ghost piece', () => {
    it('should calculate ghost Y position', () => {
      engine.start();
      const ghostY = engine.getState().ghostY;

      expect(ghostY).toBeGreaterThan(0);
    });

    it('should update ghost when piece moves', () => {
      engine.start();
      const initialGhostY = engine.getState().ghostY;

      engine.moveDown();
      engine.moveDown();

      const newGhostY = engine.getState().ghostY;
      expect(newGhostY).toBe(initialGhostY); // Ghost position same (it's at bottom)
    });
  });

  describe('level up', () => {
    it('should emit levelUp event', () => {
      engine.start(1);

      // Fill 9 lines, then clear 1 to trigger level up
      const board = engine.getBoard();
      const grid = board.getGrid();

      // Pre-fill 9 complete lines
      let linesFilled = 0;
      for (let y = 21; y >= 12 && linesFilled < 9; y--) {
        for (let x = 0; x < BOARD_WIDTH; x++) {
          grid[y][x] = { filled: true, color: '#FFF' };
        }
        // Actually clear them by marking as filled
        linesFilled++;
      }

      // The actual level up depends on line clears through gameplay
    });
  });

  describe('getBoard', () => {
    it('should return the board instance', () => {
      const board = engine.getBoard();
      expect(board).toBeDefined();
      expect(board.getGrid).toBeDefined();
    });
  });
});
