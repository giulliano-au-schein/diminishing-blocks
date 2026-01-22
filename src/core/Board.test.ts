import { describe, it, expect, beforeEach } from 'vitest';
import { Board, BOARD_WIDTH, BOARD_HEIGHT, BOARD_HEIGHT_WITH_BUFFER } from './Board';
import { createTetromino } from './Tetromino';

describe('Board', () => {
  let board: Board;

  beforeEach(() => {
    board = new Board();
  });

  describe('initialization', () => {
    it('should create empty grid with correct dimensions', () => {
      const grid = board.getGrid();
      expect(grid).toHaveLength(BOARD_HEIGHT_WITH_BUFFER); // 22 rows
      expect(grid[0]).toHaveLength(BOARD_WIDTH); // 10 columns
    });

    it('should have all cells unfilled', () => {
      const grid = board.getGrid();
      for (let y = 0; y < BOARD_HEIGHT_WITH_BUFFER; y++) {
        for (let x = 0; x < BOARD_WIDTH; x++) {
          expect(grid[y][x].filled).toBe(false);
          expect(grid[y][x].color).toBeNull();
        }
      }
    });
  });

  describe('getVisibleGrid', () => {
    it('should return only visible portion (20 rows)', () => {
      const visibleGrid = board.getVisibleGrid();
      expect(visibleGrid).toHaveLength(BOARD_HEIGHT); // 20 rows
    });

    it('should exclude buffer rows (top 2)', () => {
      // Lock a piece in the buffer zone
      const piece = createTetromino('O', 0, 0);
      board.lockPiece(piece);

      const visibleGrid = board.getVisibleGrid();
      // Buffer is rows 0-1, visible is rows 2-21
      // The O piece at y=0 should not appear in visible grid
      expect(visibleGrid[0][0].filled).toBe(false);
    });
  });

  describe('reset', () => {
    it('should clear all cells', () => {
      // Lock a piece - T piece at x=3, y=10
      // T shape rotation 0:
      // [0, 1, 0]
      // [1, 1, 1]
      // [0, 0, 0]
      // So filled cells are at (4, 10), (3, 11), (4, 11), (5, 11)
      const piece = createTetromino('T', 3, 10);
      board.lockPiece(piece);

      // Verify piece is there - center of T top row is at x=3+1=4, y=10
      expect(board.getGrid()[10][4].filled).toBe(true);
      expect(board.getGrid()[11][4].filled).toBe(true);

      // Reset
      board.reset();

      // Verify cleared
      expect(board.getGrid()[10][4].filled).toBe(false);
      expect(board.getGrid()[11][4].filled).toBe(false);
    });
  });

  describe('canPlace', () => {
    it('should allow placement in empty area', () => {
      const piece = createTetromino('T', 3, 5);
      expect(board.canPlace(piece)).toBe(true);
    });

    it('should prevent placement outside left boundary', () => {
      const piece = createTetromino('T', -1, 5);
      expect(board.canPlace(piece)).toBe(false);
    });

    it('should prevent placement outside right boundary', () => {
      const piece = createTetromino('T', BOARD_WIDTH - 1, 5);
      expect(board.canPlace(piece)).toBe(false);
    });

    it('should prevent placement below bottom boundary', () => {
      const piece = createTetromino('T', 3, BOARD_HEIGHT_WITH_BUFFER - 1);
      expect(board.canPlace(piece)).toBe(false);
    });

    it('should allow negative Y during spawn', () => {
      const piece = createTetromino('I', 3, -1);
      expect(board.canPlace(piece)).toBe(true);
    });

    it('should detect collision with existing pieces', () => {
      // Lock a piece
      const existingPiece = createTetromino('O', 4, 10);
      board.lockPiece(existingPiece);

      // Try to place another piece in same position
      const newPiece = createTetromino('T', 4, 10);
      expect(board.canPlace(newPiece)).toBe(false);
    });

    it('should check placement with offset', () => {
      const piece = createTetromino('T', 3, 5);

      // Can move right by 1
      expect(board.canPlace(piece, 1, 0)).toBe(true);

      // Can move down by 1
      expect(board.canPlace(piece, 0, 1)).toBe(true);

      // Cannot move left past boundary
      expect(board.canPlace(piece, -4, 0)).toBe(false);
    });

    it('should check placement with custom shape', () => {
      const piece = createTetromino('T', 3, 5);
      const rotatedShape = [
        [0, 1, 0],
        [0, 1, 1],
        [0, 1, 0],
      ];
      expect(board.canPlace(piece, 0, 0, rotatedShape)).toBe(true);
    });
  });

  describe('lockPiece', () => {
    it('should lock piece into grid', () => {
      const piece = createTetromino('O', 4, 10);
      board.lockPiece(piece);

      const grid = board.getGrid();
      // O piece shape at rotation 0:
      // [0, 1, 1, 0]
      // [0, 1, 1, 0]
      expect(grid[10][5].filled).toBe(true);
      expect(grid[10][6].filled).toBe(true);
      expect(grid[11][5].filled).toBe(true);
      expect(grid[11][6].filled).toBe(true);
    });

    it('should store piece color', () => {
      const piece = createTetromino('I', 3, 10);
      board.lockPiece(piece);

      const grid = board.getGrid();
      // I piece is cyan
      expect(grid[11][3].color).toBe('#00F0F0');
    });

    it('should handle pieces partially above board', () => {
      // This can happen during spawn
      const piece = createTetromino('I', 3, 0);
      // I piece row 1 has the cells, at y=0 this is row 1 of grid
      board.lockPiece(piece);

      const grid = board.getGrid();
      expect(grid[1][3].filled).toBe(true);
    });
  });

  describe('clearLines', () => {
    it('should return 0 when no lines complete', () => {
      const linesCleared = board.clearLines();
      expect(linesCleared).toBe(0);
    });

    it('should clear a single complete line', () => {
      const grid = board.getGrid();
      // Fill bottom row completely
      for (let x = 0; x < BOARD_WIDTH; x++) {
        grid[BOARD_HEIGHT_WITH_BUFFER - 1][x] = { filled: true, color: '#FFF' };
      }

      const linesCleared = board.clearLines();
      expect(linesCleared).toBe(1);

      // Bottom row should now be empty
      for (let x = 0; x < BOARD_WIDTH; x++) {
        expect(board.getGrid()[BOARD_HEIGHT_WITH_BUFFER - 1][x].filled).toBe(false);
      }
    });

    it('should clear multiple complete lines', () => {
      const grid = board.getGrid();
      // Fill bottom 2 rows
      for (let y = BOARD_HEIGHT_WITH_BUFFER - 2; y < BOARD_HEIGHT_WITH_BUFFER; y++) {
        for (let x = 0; x < BOARD_WIDTH; x++) {
          grid[y][x] = { filled: true, color: '#FFF' };
        }
      }

      const linesCleared = board.clearLines();
      expect(linesCleared).toBe(2);
    });

    it('should shift rows down after clearing', () => {
      const grid = board.getGrid();
      // Place a block at row 19
      grid[19][0] = { filled: true, color: '#FFF' };

      // Fill row 20 completely (second to last)
      for (let x = 0; x < BOARD_WIDTH; x++) {
        grid[20][x] = { filled: true, color: '#AAA' };
      }

      board.clearLines();

      // The block from row 19 should now be at row 20
      expect(board.getGrid()[20][0].filled).toBe(true);
    });

    it('should handle non-consecutive line clears', () => {
      const grid = board.getGrid();
      // Fill rows 19 and 21 (bottom-1 and bottom)
      for (let x = 0; x < BOARD_WIDTH; x++) {
        grid[19][x] = { filled: true, color: '#FFF' };
        grid[21][x] = { filled: true, color: '#AAA' };
      }
      // Leave row 20 incomplete
      grid[20][0] = { filled: true, color: '#BBB' };

      const linesCleared = board.clearLines();
      expect(linesCleared).toBe(2);
    });
  });

  describe('getCompletedLines', () => {
    it('should return empty array when no lines complete', () => {
      const lines = board.getCompletedLines();
      expect(lines).toEqual([]);
    });

    it('should return indices of complete lines', () => {
      const grid = board.getGrid();
      // Fill bottom row
      for (let x = 0; x < BOARD_WIDTH; x++) {
        grid[BOARD_HEIGHT_WITH_BUFFER - 1][x] = { filled: true, color: '#FFF' };
      }

      const lines = board.getCompletedLines();
      expect(lines).toContain(BOARD_HEIGHT_WITH_BUFFER - 1);
    });
  });

  describe('isGameOver', () => {
    it('should return false on empty board', () => {
      expect(board.isGameOver()).toBe(false);
    });

    it('should return false when pieces below buffer', () => {
      // Lock piece below buffer zone (row 2+)
      const piece = createTetromino('T', 3, 5);
      board.lockPiece(piece);
      expect(board.isGameOver()).toBe(false);
    });

    it('should return true when piece in buffer zone row 0', () => {
      const grid = board.getGrid();
      grid[0][5] = { filled: true, color: '#FFF' };
      expect(board.isGameOver()).toBe(true);
    });

    it('should return true when piece in buffer zone row 1', () => {
      const grid = board.getGrid();
      grid[1][5] = { filled: true, color: '#FFF' };
      expect(board.isGameOver()).toBe(true);
    });
  });

  describe('getGhostY', () => {
    it('should return landing position for piece', () => {
      const piece = createTetromino('I', 3, 0);
      const ghostY = board.getGhostY(piece);

      // I piece should land at bottom
      // I shape at rotation 0 has filled cells at row 1
      // So ghostY should be BOARD_HEIGHT_WITH_BUFFER - 2 - 1 = 19
      expect(ghostY).toBe(20); // Lands with bottom at row 21
    });

    it('should account for existing pieces', () => {
      // Lock a piece at bottom
      const existingPiece = createTetromino('O', 4, 19);
      board.lockPiece(existingPiece);

      // Drop another piece in same column
      const fallingPiece = createTetromino('I', 3, 0);
      const ghostY = board.getGhostY(fallingPiece);

      // Should stop above the existing piece
      expect(ghostY).toBeLessThan(19);
    });

    it('should return current Y if piece cannot move down', () => {
      // Place piece that already can't move
      const piece = createTetromino('I', 3, 20);
      const ghostY = board.getGhostY(piece);
      expect(ghostY).toBe(20);
    });
  });

  describe('debug', () => {
    it('should not throw', () => {
      expect(() => board.debug()).not.toThrow();
    });
  });
});

describe('Board constants', () => {
  it('should have correct board dimensions', () => {
    expect(BOARD_WIDTH).toBe(10);
    expect(BOARD_HEIGHT).toBe(20);
    expect(BOARD_HEIGHT_WITH_BUFFER).toBe(22);
  });
});
