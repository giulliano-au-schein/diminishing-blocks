// Board: 10x20 visible grid (+ 2 hidden rows at top for spawning)
// Handles collision detection and line clearing

import { Tetromino } from './Tetromino';

export const BOARD_WIDTH = 10;
export const BOARD_HEIGHT = 20;
export const BOARD_HEIGHT_WITH_BUFFER = 22; // 2 hidden rows at top

export interface Cell {
  filled: boolean;
  color: string | null;
}

export class Board {
  private grid: Cell[][];

  constructor() {
    this.grid = this.createEmptyGrid();
  }

  private createEmptyGrid(): Cell[][] {
    const grid: Cell[][] = [];
    for (let y = 0; y < BOARD_HEIGHT_WITH_BUFFER; y++) {
      const row: Cell[] = [];
      for (let x = 0; x < BOARD_WIDTH; x++) {
        row.push({ filled: false, color: null });
      }
      grid.push(row);
    }
    return grid;
  }

  public reset(): void {
    this.grid = this.createEmptyGrid();
  }

  public getGrid(): Cell[][] {
    return this.grid;
  }

  public getVisibleGrid(): Cell[][] {
    // Return only the visible portion (rows 2-21, which maps to 0-19 visible)
    return this.grid.slice(2);
  }

  // Check if a piece can be placed at a given position
  public canPlace(tetromino: Tetromino, offsetX: number = 0, offsetY: number = 0, shape?: number[][]): boolean {
    const pieceShape = shape || tetromino.shape;
    const newX = tetromino.position.x + offsetX;
    const newY = tetromino.position.y + offsetY;

    for (let py = 0; py < pieceShape.length; py++) {
      for (let px = 0; px < pieceShape[py].length; px++) {
        if (pieceShape[py][px]) {
          const boardX = newX + px;
          const boardY = newY + py;

          // Check boundaries
          if (boardX < 0 || boardX >= BOARD_WIDTH) {
            return false;
          }
          if (boardY >= BOARD_HEIGHT_WITH_BUFFER) {
            return false;
          }
          // Allow negative Y (above board) during spawn
          if (boardY < 0) {
            continue;
          }

          // Check collision with existing pieces
          if (this.grid[boardY][boardX].filled) {
            return false;
          }
        }
      }
    }
    return true;
  }

  // Lock a piece into the board
  public lockPiece(tetromino: Tetromino): void {
    const { shape, position, color } = tetromino;

    for (let py = 0; py < shape.length; py++) {
      for (let px = 0; px < shape[py].length; px++) {
        if (shape[py][px]) {
          const boardX = position.x + px;
          const boardY = position.y + py;

          if (boardY >= 0 && boardY < BOARD_HEIGHT_WITH_BUFFER && boardX >= 0 && boardX < BOARD_WIDTH) {
            this.grid[boardY][boardX] = { filled: true, color };
          }
        }
      }
    }
  }

  // Clear completed lines and return the number cleared
  public clearLines(): number {
    const linesToClear: number[] = [];

    // Find all completed lines
    for (let y = 0; y < BOARD_HEIGHT_WITH_BUFFER; y++) {
      if (this.isLineComplete(y)) {
        linesToClear.push(y);
      }
    }

    // Remove completed lines from bottom to top
    for (const lineY of linesToClear.sort((a, b) => b - a)) {
      this.grid.splice(lineY, 1);
      // Add new empty line at top
      const newRow: Cell[] = [];
      for (let x = 0; x < BOARD_WIDTH; x++) {
        newRow.push({ filled: false, color: null });
      }
      this.grid.unshift(newRow);
    }

    return linesToClear.length;
  }

  private isLineComplete(y: number): boolean {
    for (let x = 0; x < BOARD_WIDTH; x++) {
      if (!this.grid[y][x].filled) {
        return false;
      }
    }
    return true;
  }

  // Get lines that are about to be cleared (for animation)
  public getCompletedLines(): number[] {
    const lines: number[] = [];
    for (let y = 0; y < BOARD_HEIGHT_WITH_BUFFER; y++) {
      if (this.isLineComplete(y)) {
        lines.push(y);
      }
    }
    return lines;
  }

  // Check if the game is over (pieces stacked above visible area)
  public isGameOver(): boolean {
    // Check if any cell in the buffer zone (rows 0-1) is filled
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < BOARD_WIDTH; x++) {
        if (this.grid[y][x].filled) {
          return true;
        }
      }
    }
    return false;
  }

  // Get the ghost piece Y position (where piece would land)
  public getGhostY(tetromino: Tetromino): number {
    let ghostY = tetromino.position.y;
    while (this.canPlace(tetromino, 0, ghostY - tetromino.position.y + 1)) {
      ghostY++;
    }
    return ghostY;
  }

  // Debug: print board to console
  public debug(): void {
    console.log('Board:');
    for (let y = 0; y < BOARD_HEIGHT_WITH_BUFFER; y++) {
      let row = y < 10 ? ` ${y}|` : `${y}|`;
      for (let x = 0; x < BOARD_WIDTH; x++) {
        row += this.grid[y][x].filled ? '#' : '.';
      }
      row += '|';
      console.log(row);
    }
    console.log('  +' + '-'.repeat(BOARD_WIDTH) + '+');
  }
}
