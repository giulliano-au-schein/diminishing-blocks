import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  createTetromino,
  rotateTetromino,
  getWallKicks,
  PieceBag,
  TETROMINO_SHAPES,
  PIECE_COLORS,
  TetrominoType,
} from './Tetromino';

describe('Tetromino', () => {
  describe('createTetromino', () => {
    it('should create a tetromino with correct type', () => {
      const piece = createTetromino('T');
      expect(piece.type).toBe('T');
    });

    it('should use default position when not specified', () => {
      const piece = createTetromino('I');
      expect(piece.position).toEqual({ x: 3, y: 0 });
    });

    it('should use custom position when specified', () => {
      const piece = createTetromino('O', 5, 10);
      expect(piece.position).toEqual({ x: 5, y: 10 });
    });

    it('should start at rotation 0', () => {
      const piece = createTetromino('S');
      expect(piece.rotation).toBe(0);
    });

    it('should have correct initial shape', () => {
      const piece = createTetromino('T');
      expect(piece.shape).toEqual(TETROMINO_SHAPES['T'][0]);
    });

    it('should have correct color', () => {
      const piece = createTetromino('I');
      expect(piece.color).toBe(PIECE_COLORS['I']);
      expect(piece.color).toBe('#00F0F0'); // Cyan
    });
  });

  describe('rotateTetromino', () => {
    it('should rotate clockwise correctly', () => {
      const piece = createTetromino('T');
      const result = rotateTetromino(piece, 1);

      expect(result.rotation).toBe(1);
      expect(result.shape).toEqual(TETROMINO_SHAPES['T'][1]);
    });

    it('should rotate counter-clockwise correctly', () => {
      const piece = createTetromino('T');
      const result = rotateTetromino(piece, -1);

      expect(result.rotation).toBe(3); // 0 - 1 + 4 = 3
      expect(result.shape).toEqual(TETROMINO_SHAPES['T'][3]);
    });

    it('should wrap around after full rotation', () => {
      let piece = createTetromino('T');

      // Rotate 4 times clockwise
      for (let i = 0; i < 4; i++) {
        const result = rotateTetromino(piece, 1);
        piece = { ...piece, rotation: result.rotation, shape: result.shape };
      }

      expect(piece.rotation).toBe(0);
      expect(piece.shape).toEqual(TETROMINO_SHAPES['T'][0]);
    });
  });

  describe('getWallKicks', () => {
    describe('JLSTZ pieces', () => {
      it('should return 5 kick positions for 0->1 rotation', () => {
        const kicks = getWallKicks('T', 0, 1);
        expect(kicks).toHaveLength(5);
        expect(kicks[0]).toEqual({ x: 0, y: 0 });
      });

      it('should return 5 kick positions for 1->2 rotation', () => {
        const kicks = getWallKicks('J', 1, 2);
        expect(kicks).toHaveLength(5);
      });

      it('should return 5 kick positions for 2->3 rotation', () => {
        const kicks = getWallKicks('L', 2, 3);
        expect(kicks).toHaveLength(5);
      });

      it('should return 5 kick positions for 3->0 rotation', () => {
        const kicks = getWallKicks('S', 3, 0);
        expect(kicks).toHaveLength(5);
      });
    });

    describe('I piece', () => {
      it('should return I-specific wall kicks', () => {
        const kicksT = getWallKicks('T', 0, 1);
        const kicksI = getWallKicks('I', 0, 1);

        // I piece has different kick data
        expect(kicksI).not.toEqual(kicksT);
        expect(kicksI).toHaveLength(5);
      });
    });

    describe('O piece', () => {
      it('should return single no-offset kick (O does not rotate visually)', () => {
        const kicks = getWallKicks('O', 0, 1);
        expect(kicks).toEqual([{ x: 0, y: 0 }]);
      });
    });
  });

  describe('PIECE_COLORS', () => {
    it('should have all 7 piece types', () => {
      const types: TetrominoType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
      types.forEach((type) => {
        expect(PIECE_COLORS[type]).toBeDefined();
      });
    });

    it('should have correct color values', () => {
      expect(PIECE_COLORS['I']).toBe('#00F0F0'); // Cyan
      expect(PIECE_COLORS['O']).toBe('#F0F000'); // Yellow
      expect(PIECE_COLORS['T']).toBe('#A000F0'); // Purple
      expect(PIECE_COLORS['S']).toBe('#00F000'); // Green
      expect(PIECE_COLORS['Z']).toBe('#F00000'); // Red
      expect(PIECE_COLORS['J']).toBe('#0000F0'); // Blue
      expect(PIECE_COLORS['L']).toBe('#F0A000'); // Orange
    });
  });

  describe('TETROMINO_SHAPES', () => {
    it('should have 4 rotation states for each piece', () => {
      const types: TetrominoType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
      types.forEach((type) => {
        expect(TETROMINO_SHAPES[type]).toHaveLength(4);
      });
    });

    it('should have I piece as 4x4 grid', () => {
      const iShape = TETROMINO_SHAPES['I'][0];
      expect(iShape).toHaveLength(4);
      iShape.forEach((row) => {
        expect(row).toHaveLength(4);
      });
    });

    it('should have O piece as 4x4 grid', () => {
      const oShape = TETROMINO_SHAPES['O'][0];
      expect(oShape).toHaveLength(4);
      oShape.forEach((row) => {
        expect(row).toHaveLength(4);
      });
    });

    it('should have T/S/Z/J/L pieces as 3x3 grids', () => {
      const types: TetrominoType[] = ['T', 'S', 'Z', 'J', 'L'];
      types.forEach((type) => {
        const shape = TETROMINO_SHAPES[type][0];
        expect(shape).toHaveLength(3);
        shape.forEach((row) => {
          expect(row).toHaveLength(3);
        });
      });
    });
  });
});

describe('PieceBag', () => {
  let bag: PieceBag;

  beforeEach(() => {
    bag = new PieceBag();
  });

  describe('next', () => {
    it('should return a valid tetromino type', () => {
      const validTypes: TetrominoType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
      const piece = bag.next();
      expect(validTypes).toContain(piece);
    });

    it('should return all 7 pieces within first 7 draws', () => {
      const pieces: TetrominoType[] = [];
      for (let i = 0; i < 7; i++) {
        pieces.push(bag.next());
      }

      const uniquePieces = new Set(pieces);
      expect(uniquePieces.size).toBe(7);
    });

    it('should refill bag after 7 pieces', () => {
      // Draw 7 pieces
      for (let i = 0; i < 7; i++) {
        bag.next();
      }

      // Should still be able to draw more
      const piece8 = bag.next();
      expect(['I', 'O', 'T', 'S', 'Z', 'J', 'L']).toContain(piece8);
    });

    it('should guarantee all 7 pieces in every bag of 7', () => {
      // Test multiple bags
      for (let bag_num = 0; bag_num < 5; bag_num++) {
        const pieces: TetrominoType[] = [];
        for (let i = 0; i < 7; i++) {
          pieces.push(bag.next());
        }
        const uniquePieces = new Set(pieces);
        expect(uniquePieces.size).toBe(7);
      }
    });
  });

  describe('peek', () => {
    it('should return requested number of pieces', () => {
      const peeked = bag.peek(3);
      expect(peeked).toHaveLength(3);
    });

    it('should not consume pieces from bag', () => {
      // Peek should not affect subsequent next() calls
      bag.peek(3);

      // We should still be able to get all 7 pieces in first bag
      const pieces: TetrominoType[] = [];
      for (let i = 0; i < 7; i++) {
        pieces.push(bag.next());
      }
      const uniquePieces = new Set(pieces);
      expect(uniquePieces.size).toBe(7);
    });

    it('should return valid piece types', () => {
      const peeked = bag.peek(5);
      const validTypes: TetrominoType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
      peeked.forEach((piece) => {
        expect(validTypes).toContain(piece);
      });
    });

    it('should handle peeking across bag boundaries', () => {
      // Draw 5 pieces
      for (let i = 0; i < 5; i++) {
        bag.next();
      }

      // Peek 5 (2 from current bag, 3 from next)
      const peeked = bag.peek(5);
      expect(peeked).toHaveLength(5);
    });
  });

  describe('randomization', () => {
    it('should produce different orders (probabilistic)', () => {
      // Create multiple bags and verify they don't all have same order
      const sequences: string[] = [];

      for (let i = 0; i < 10; i++) {
        const testBag = new PieceBag();
        const sequence: TetrominoType[] = [];
        for (let j = 0; j < 7; j++) {
          sequence.push(testBag.next());
        }
        sequences.push(sequence.join(''));
      }

      // At least some sequences should be different
      const uniqueSequences = new Set(sequences);
      expect(uniqueSequences.size).toBeGreaterThan(1);
    });
  });
});
