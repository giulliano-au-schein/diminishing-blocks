import { describe, it, expect, beforeEach } from 'vitest';
import { Scorer } from './Scorer';

describe('Scorer', () => {
  let scorer: Scorer;

  beforeEach(() => {
    scorer = new Scorer();
  });

  describe('initialization', () => {
    it('should start with default values', () => {
      const state = scorer.getState();
      expect(state.score).toBe(0);
      expect(state.level).toBe(1);
      expect(state.lines).toBe(0);
      expect(state.combo).toBe(-1);
    });

    it('should respect custom start level', () => {
      const customScorer = new Scorer(5);
      expect(customScorer.getState().level).toBe(5);
    });
  });

  describe('reset', () => {
    it('should reset all values', () => {
      scorer.addLineClear(4);
      scorer.addSoftDrop(10);
      scorer.reset(3);

      const state = scorer.getState();
      expect(state.score).toBe(0);
      expect(state.level).toBe(3);
      expect(state.lines).toBe(0);
      expect(state.combo).toBe(-1);
    });
  });

  describe('line clear scoring', () => {
    it('should award 100 points for single at level 1', () => {
      const points = scorer.addLineClear(1);
      expect(points).toBe(100);
      expect(scorer.getState().score).toBe(100);
    });

    it('should award 300 points for double at level 1', () => {
      const points = scorer.addLineClear(2);
      expect(points).toBe(300);
    });

    it('should award 500 points for triple at level 1', () => {
      const points = scorer.addLineClear(3);
      expect(points).toBe(500);
    });

    it('should award 800 points for Tetris at level 1', () => {
      const points = scorer.addLineClear(4);
      expect(points).toBe(800);
    });

    it('should scale points with level', () => {
      const scorer5 = new Scorer(5);
      const points = scorer5.addLineClear(1);
      expect(points).toBe(100 * 5); // 500 points
    });

    it('should track total lines cleared', () => {
      scorer.addLineClear(2);
      scorer.addLineClear(3);
      expect(scorer.getState().lines).toBe(5);
    });
  });

  describe('combo system', () => {
    it('should start combo at -1', () => {
      expect(scorer.getState().combo).toBe(-1);
    });

    it('should increment combo on consecutive line clears', () => {
      scorer.addLineClear(1); // combo becomes 0
      expect(scorer.getState().combo).toBe(0);

      scorer.addLineClear(1); // combo becomes 1
      expect(scorer.getState().combo).toBe(1);

      scorer.addLineClear(1); // combo becomes 2
      expect(scorer.getState().combo).toBe(2);
    });

    it('should reset combo on no line clear', () => {
      scorer.addLineClear(1);
      scorer.addLineClear(1);
      expect(scorer.getState().combo).toBe(1);

      scorer.addLineClear(0);
      expect(scorer.getState().combo).toBe(-1);
    });

    it('should award combo bonus points', () => {
      // First clear: no combo bonus (combo = 0)
      scorer.addLineClear(1); // 100 points, combo = 0

      // Second clear: combo = 1, bonus = 50 * 1 * 1 = 50
      const points2 = scorer.addLineClear(1);
      expect(points2).toBe(100 + 50); // 150

      // Third clear: combo = 2, bonus = 50 * 2 * 1 = 100
      const points3 = scorer.addLineClear(1);
      expect(points3).toBe(100 + 100); // 200
    });
  });

  describe('back-to-back Tetris', () => {
    it('should award 1.5x bonus for back-to-back Tetris', () => {
      // First Tetris: 800 points
      const first = scorer.addLineClear(4);
      expect(first).toBe(800);

      // Second consecutive Tetris: 800 * 1.5 + combo bonus
      const second = scorer.addLineClear(4);
      // Base: 800, combo bonus: 50 * 1 * 1 = 50, total before B2B: 850
      // With B2B: floor(850 * 1.5) = 1275
      expect(second).toBe(1275);
    });

    it('should reset back-to-back on non-Tetris clear', () => {
      scorer.addLineClear(4); // First Tetris
      scorer.addLineClear(1); // Single breaks B2B
      const third = scorer.addLineClear(4); // Third Tetris, no B2B

      // 800 + combo bonus (50 * 2 * 1 = 100) = 900 (no B2B multiplier)
      expect(third).toBe(900);
    });
  });

  describe('drop points', () => {
    it('should award 1 point per cell for soft drop', () => {
      scorer.addSoftDrop(5);
      expect(scorer.getState().score).toBe(5);
    });

    it('should award 2 points per cell for hard drop', () => {
      scorer.addHardDrop(10);
      expect(scorer.getState().score).toBe(20);
    });
  });

  describe('level progression', () => {
    it('should level up after 10 lines', () => {
      for (let i = 0; i < 10; i++) {
        scorer.addLineClear(1);
      }
      expect(scorer.getState().level).toBe(2);
    });

    it('should level up correctly with larger clears', () => {
      scorer.addLineClear(4); // 4 lines
      scorer.addLineClear(4); // 8 lines
      scorer.addLineClear(2); // 10 lines = level 2
      expect(scorer.getState().level).toBe(2);
    });
  });

  describe('drop interval', () => {
    it('should start at 1000ms at level 1', () => {
      expect(scorer.getDropInterval()).toBe(1000);
    });

    it('should decrease by 80ms per level', () => {
      const scorer2 = new Scorer(2);
      expect(scorer2.getDropInterval()).toBe(920);

      const scorer5 = new Scorer(5);
      expect(scorer5.getDropInterval()).toBe(680);
    });

    it('should have minimum of 50ms', () => {
      const scorerHigh = new Scorer(20);
      expect(scorerHigh.getDropInterval()).toBe(50);
    });
  });

  describe('lock delay', () => {
    it('should return constant 500ms', () => {
      expect(scorer.getLockDelay()).toBe(500);
    });
  });
});
