// Scoring system following original Tetris guidelines
// Points scale with level for higher scores at harder difficulties

export interface ScoreState {
  score: number;
  level: number;
  lines: number;
  combo: number;
}

// Base points for line clears (multiplied by level + 1)
const LINE_CLEAR_POINTS: Record<number, number> = {
  1: 100,   // Single
  2: 300,   // Double
  3: 500,   // Triple
  4: 800,   // Tetris
};

// Points for other actions
const SOFT_DROP_POINTS = 1;  // Per cell
const HARD_DROP_POINTS = 2;  // Per cell

// Lines needed to advance each level
const LINES_PER_LEVEL = 10;

export class Scorer {
  private score: number = 0;
  private level: number = 1;
  private lines: number = 0;
  private combo: number = -1; // -1 means no active combo
  private backToBack: boolean = false; // For back-to-back Tetris/T-spin bonus

  constructor(startLevel: number = 1) {
    this.level = startLevel;
  }

  public reset(startLevel: number = 1): void {
    this.score = 0;
    this.level = startLevel;
    this.lines = 0;
    this.combo = -1;
    this.backToBack = false;
  }

  public getState(): ScoreState {
    return {
      score: this.score,
      level: this.level,
      lines: this.lines,
      combo: this.combo,
    };
  }

  // Add points for line clears
  public addLineClear(linesCleared: number): number {
    if (linesCleared === 0) {
      this.combo = -1; // Reset combo
      return 0;
    }

    // Base points
    const basePoints = LINE_CLEAR_POINTS[linesCleared] || 0;
    let points = basePoints * (this.level);

    // Combo bonus (50 * combo * level)
    this.combo++;
    if (this.combo > 0) {
      points += 50 * this.combo * this.level;
    }

    // Back-to-back bonus for consecutive Tetris (4-line clears)
    if (linesCleared === 4) {
      if (this.backToBack) {
        points = Math.floor(points * 1.5);
      }
      this.backToBack = true;
    } else {
      this.backToBack = false;
    }

    this.score += points;
    this.lines += linesCleared;

    // Level up check
    this.checkLevelUp();

    return points;
  }

  // Add points for soft drop
  public addSoftDrop(cells: number = 1): void {
    this.score += cells * SOFT_DROP_POINTS;
  }

  // Add points for hard drop
  public addHardDrop(cells: number): void {
    this.score += cells * HARD_DROP_POINTS;
  }

  private checkLevelUp(): void {
    const targetLevel = Math.floor(this.lines / LINES_PER_LEVEL) + 1;
    if (targetLevel > this.level) {
      this.level = targetLevel;
    }
  }

  // Get the gravity speed (ms per drop) based on level
  // Classic NES Tetris formula approximation
  public getDropInterval(): number {
    // Level 1: 1000ms, decreasing as level increases
    // Minimum of 50ms at high levels
    const baseSpeed = 1000;
    const minSpeed = 50;
    const speedDecrease = 80; // ms decrease per level

    const speed = Math.max(minSpeed, baseSpeed - (this.level - 1) * speedDecrease);
    return speed;
  }

  // Get lock delay (time before piece locks after landing)
  public getLockDelay(): number {
    // Constant 500ms lock delay (standard guideline)
    return 500;
  }
}
