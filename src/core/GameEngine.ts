// GameEngine: Core game loop and state management
// Handles piece movement, rotation, gravity, and game flow

import { Board, BOARD_WIDTH } from './Board';
import {
  Tetromino,
  TetrominoType,
  PieceBag,
  createTetromino,
  rotateTetromino,
  getWallKicks,
} from './Tetromino';
import { Scorer, ScoreState } from './Scorer';

export type GameState = 'idle' | 'playing' | 'paused' | 'gameover';

export interface GameStats extends ScoreState {
  gameState: GameState;
  currentPiece: Tetromino | null;
  holdPiece: TetrominoType | null;
  nextPieces: TetrominoType[];
  ghostY: number;
  canHold: boolean;
}

export type GameEvent =
  | { type: 'lineClear'; lines: number; points: number }
  | { type: 'levelUp'; level: number }
  | { type: 'gameOver'; finalScore: number }
  | { type: 'pieceLock' }
  | { type: 'hardDrop'; cells: number }
  | { type: 'hold' }
  | { type: 'tetris' };

export type GameEventCallback = (event: GameEvent) => void;

export class GameEngine {
  private board: Board;
  private scorer: Scorer;
  private pieceBag: PieceBag;

  private currentPiece: Tetromino | null = null;
  private holdPiece: TetrominoType | null = null;
  private canHold: boolean = true;

  private gameState: GameState = 'idle';
  private lastDropTime: number = 0;
  private lastLockTime: number = 0;
  private isLocking: boolean = false;
  private lockMoves: number = 0;
  private readonly MAX_LOCK_MOVES = 15; // Max moves during lock delay

  private eventCallback: GameEventCallback | null = null;

  constructor() {
    this.board = new Board();
    this.scorer = new Scorer();
    this.pieceBag = new PieceBag();
  }

  public onEvent(callback: GameEventCallback): void {
    this.eventCallback = callback;
  }

  private emit(event: GameEvent): void {
    if (this.eventCallback) {
      this.eventCallback(event);
    }
  }

  public start(startLevel: number = 1): void {
    this.board.reset();
    this.scorer.reset(startLevel);
    this.pieceBag = new PieceBag();
    this.holdPiece = null;
    this.canHold = true;
    this.currentPiece = null;
    this.isLocking = false;
    this.lockMoves = 0;
    this.gameState = 'playing';
    this.spawnPiece();
    this.lastDropTime = performance.now();
  }

  public pause(): void {
    if (this.gameState === 'playing') {
      this.gameState = 'paused';
    }
  }

  public resume(): void {
    if (this.gameState === 'paused') {
      this.gameState = 'playing';
      this.lastDropTime = performance.now();
    }
  }

  public togglePause(): void {
    if (this.gameState === 'playing') {
      this.pause();
    } else if (this.gameState === 'paused') {
      this.resume();
    }
  }

  public getState(): GameStats {
    return {
      ...this.scorer.getState(),
      gameState: this.gameState,
      currentPiece: this.currentPiece,
      holdPiece: this.holdPiece,
      nextPieces: this.pieceBag.peek(3),
      ghostY: this.currentPiece ? this.board.getGhostY(this.currentPiece) : 0,
      canHold: this.canHold,
    };
  }

  public getBoard(): Board {
    return this.board;
  }

  private spawnPiece(): boolean {
    const type = this.pieceBag.next();
    // Spawn at top center, accounting for piece width
    const spawnX = Math.floor((BOARD_WIDTH - 4) / 2);
    const spawnY = 0; // Top of the buffer zone

    this.currentPiece = createTetromino(type, spawnX, spawnY);

    // Check if piece can be placed (game over condition)
    if (!this.board.canPlace(this.currentPiece)) {
      this.gameState = 'gameover';
      this.emit({ type: 'gameOver', finalScore: this.scorer.getState().score });
      return false;
    }

    this.isLocking = false;
    this.lockMoves = 0;
    this.canHold = true;
    return true;
  }

  // Main update loop - call this every frame
  public update(currentTime: number): void {
    if (this.gameState !== 'playing' || !this.currentPiece) {
      return;
    }

    const dropInterval = this.scorer.getDropInterval();

    // Handle gravity
    if (currentTime - this.lastDropTime >= dropInterval) {
      this.moveDown();
      this.lastDropTime = currentTime;
    }

    // Handle lock delay
    if (this.isLocking) {
      if (currentTime - this.lastLockTime >= this.scorer.getLockDelay()) {
        this.lockPiece();
      }
    }
  }

  // Movement methods
  public moveLeft(): boolean {
    if (this.gameState !== 'playing' || !this.currentPiece) return false;

    if (this.board.canPlace(this.currentPiece, -1, 0)) {
      this.currentPiece.position.x -= 1;
      this.handleLockMove();
      return true;
    }
    return false;
  }

  public moveRight(): boolean {
    if (this.gameState !== 'playing' || !this.currentPiece) return false;

    if (this.board.canPlace(this.currentPiece, 1, 0)) {
      this.currentPiece.position.x += 1;
      this.handleLockMove();
      return true;
    }
    return false;
  }

  public moveDown(): boolean {
    if (this.gameState !== 'playing' || !this.currentPiece) return false;

    if (this.board.canPlace(this.currentPiece, 0, 1)) {
      this.currentPiece.position.y += 1;
      this.isLocking = false;
      return true;
    } else {
      // Piece has landed, start lock delay
      if (!this.isLocking) {
        this.isLocking = true;
        this.lastLockTime = performance.now();
      }
      return false;
    }
  }

  public softDrop(): boolean {
    if (this.moveDown()) {
      this.scorer.addSoftDrop(1);
      this.lastDropTime = performance.now();
      return true;
    }
    return false;
  }

  public hardDrop(): void {
    if (this.gameState !== 'playing' || !this.currentPiece) return;

    let cells = 0;
    while (this.board.canPlace(this.currentPiece, 0, 1)) {
      this.currentPiece.position.y += 1;
      cells++;
    }

    this.scorer.addHardDrop(cells);
    this.emit({ type: 'hardDrop', cells });
    this.lockPiece();
  }

  public rotate(direction: 1 | -1): boolean {
    if (this.gameState !== 'playing' || !this.currentPiece) return false;

    const { rotation: newRotation, shape: newShape } = rotateTetromino(this.currentPiece, direction);
    const wallKicks = getWallKicks(this.currentPiece.type, this.currentPiece.rotation, newRotation);

    // Try each wall kick position
    for (const kick of wallKicks) {
      if (this.board.canPlace(this.currentPiece, kick.x, kick.y, newShape)) {
        this.currentPiece.position.x += kick.x;
        this.currentPiece.position.y += kick.y;
        this.currentPiece.rotation = newRotation;
        this.currentPiece.shape = newShape;
        this.handleLockMove();
        return true;
      }
    }

    return false;
  }

  public rotateClockwise(): boolean {
    return this.rotate(1);
  }

  public rotateCounterClockwise(): boolean {
    return this.rotate(-1);
  }

  public hold(): boolean {
    if (this.gameState !== 'playing' || !this.currentPiece || !this.canHold) {
      return false;
    }

    const currentType = this.currentPiece.type;

    if (this.holdPiece) {
      // Swap with hold piece
      const spawnX = Math.floor((BOARD_WIDTH - 4) / 2);
      this.currentPiece = createTetromino(this.holdPiece, spawnX, 0);
    } else {
      // First hold - spawn new piece
      this.spawnPiece();
    }

    this.holdPiece = currentType;
    this.canHold = false;
    this.isLocking = false;
    this.lockMoves = 0;
    this.emit({ type: 'hold' });
    return true;
  }

  private handleLockMove(): void {
    if (this.isLocking) {
      this.lockMoves++;
      if (this.lockMoves < this.MAX_LOCK_MOVES) {
        // Reset lock timer on successful move
        this.lastLockTime = performance.now();
      }
      // If we've hit max lock moves, don't reset timer - let it lock
    }

    // Check if piece is no longer on ground after move
    if (this.currentPiece && this.board.canPlace(this.currentPiece, 0, 1)) {
      this.isLocking = false;
      this.lockMoves = 0;
    }
  }

  private lockPiece(): void {
    if (!this.currentPiece) return;

    this.board.lockPiece(this.currentPiece);
    this.emit({ type: 'pieceLock' });

    // Clear lines
    const previousLevel = this.scorer.getState().level;
    const linesCleared = this.board.clearLines();

    if (linesCleared > 0) {
      const points = this.scorer.addLineClear(linesCleared);
      this.emit({ type: 'lineClear', lines: linesCleared, points });

      if (linesCleared === 4) {
        this.emit({ type: 'tetris' });
      }

      // Check for level up
      const newLevel = this.scorer.getState().level;
      if (newLevel > previousLevel) {
        this.emit({ type: 'levelUp', level: newLevel });
      }
    } else {
      // Reset combo on no lines
      this.scorer.addLineClear(0);
    }

    // Check for game over
    if (this.board.isGameOver()) {
      this.gameState = 'gameover';
      this.emit({ type: 'gameOver', finalScore: this.scorer.getState().score });
      return;
    }

    // Spawn next piece
    this.spawnPiece();
    this.lastDropTime = performance.now();
  }
}
