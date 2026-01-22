// Main renderer for the Tetris game
// Handles board, pieces, UI, and visual effects

import { Board, BOARD_WIDTH, BOARD_HEIGHT } from '../core/Board';
import { Tetromino, TetrominoType, PIECE_COLORS, TETROMINO_SHAPES } from '../core/Tetromino';
import { GameStats } from '../core/GameEngine';

export interface RenderConfig {
  cellSize: number;
  boardX: number;
  boardY: number;
  colors: {
    background: string;
    boardBackground: string;
    gridLine: string;
    ghost: string;
  };
}

const DEFAULT_CONFIG: RenderConfig = {
  cellSize: 30,
  boardX: 200,
  boardY: 50,
  colors: {
    background: '#0a0a1a',
    boardBackground: '#1a1a2e',
    gridLine: '#2a2a4e',
    ghost: 'rgba(255, 255, 255, 0.2)',
  },
};

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private config: RenderConfig;

  // Animation state
  private lineClearAnimation: { lines: number[]; progress: number } | null = null;
  private screenShake: { intensity: number; duration: number; startTime: number } | null = null;

  constructor(canvas: HTMLCanvasElement, config: Partial<RenderConfig> = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  public render(board: Board, stats: GameStats): void {
    const { ctx, config } = this;

    // Clear canvas
    ctx.fillStyle = config.colors.background;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Apply screen shake if active
    ctx.save();
    if (this.screenShake) {
      const elapsed = performance.now() - this.screenShake.startTime;
      if (elapsed < this.screenShake.duration) {
        const progress = elapsed / this.screenShake.duration;
        const intensity = this.screenShake.intensity * (1 - progress);
        const shakeX = (Math.random() - 0.5) * intensity * 2;
        const shakeY = (Math.random() - 0.5) * intensity * 2;
        ctx.translate(shakeX, shakeY);
      } else {
        this.screenShake = null;
      }
    }

    // Draw board background
    this.drawBoardBackground();

    // Draw locked pieces on board
    this.drawBoard(board);

    // Draw ghost piece
    if (stats.currentPiece && stats.gameState === 'playing') {
      this.drawGhostPiece(stats.currentPiece, stats.ghostY);
    }

    // Draw current piece
    if (stats.currentPiece && stats.gameState === 'playing') {
      this.drawPiece(stats.currentPiece, config.boardX, config.boardY);
    }

    // Draw line clear animation
    if (this.lineClearAnimation) {
      this.drawLineClearAnimation();
    }

    ctx.restore();

    // Draw UI elements (not affected by shake)
    this.drawUI(stats);

    // Draw pause/game over overlay
    if (stats.gameState === 'paused') {
      this.drawPauseOverlay();
    } else if (stats.gameState === 'gameover') {
      this.drawGameOverOverlay(stats.score);
    }
  }

  private drawBoardBackground(): void {
    const { ctx, config } = this;
    const { cellSize, boardX, boardY, colors } = config;

    // Board background
    ctx.fillStyle = colors.boardBackground;
    ctx.fillRect(boardX, boardY, BOARD_WIDTH * cellSize, BOARD_HEIGHT * cellSize);

    // Grid lines
    ctx.strokeStyle = colors.gridLine;
    ctx.lineWidth = 1;

    // Vertical lines
    for (let x = 0; x <= BOARD_WIDTH; x++) {
      ctx.beginPath();
      ctx.moveTo(boardX + x * cellSize, boardY);
      ctx.lineTo(boardX + x * cellSize, boardY + BOARD_HEIGHT * cellSize);
      ctx.stroke();
    }

    // Horizontal lines
    for (let y = 0; y <= BOARD_HEIGHT; y++) {
      ctx.beginPath();
      ctx.moveTo(boardX, boardY + y * cellSize);
      ctx.lineTo(boardX + BOARD_WIDTH * cellSize, boardY + y * cellSize);
      ctx.stroke();
    }

    // Board border
    ctx.strokeStyle = '#4a4a6e';
    ctx.lineWidth = 2;
    ctx.strokeRect(boardX, boardY, BOARD_WIDTH * cellSize, BOARD_HEIGHT * cellSize);
  }

  private drawBoard(board: Board): void {
    const { config } = this;
    const { cellSize, boardX, boardY } = config;
    const grid = board.getVisibleGrid();

    for (let y = 0; y < BOARD_HEIGHT; y++) {
      for (let x = 0; x < BOARD_WIDTH; x++) {
        const cell = grid[y][x];
        if (cell.filled && cell.color) {
          this.drawCell(boardX + x * cellSize, boardY + y * cellSize, cell.color);
        }
      }
    }
  }

  private drawPiece(piece: Tetromino, offsetX: number, offsetY: number): void {
    const { config } = this;
    const { cellSize } = config;

    for (let py = 0; py < piece.shape.length; py++) {
      for (let px = 0; px < piece.shape[py].length; px++) {
        if (piece.shape[py][px]) {
          const drawX = offsetX + (piece.position.x + px) * cellSize;
          // Adjust for buffer zone (piece.position.y includes buffer)
          const drawY = offsetY + (piece.position.y + py - 2) * cellSize;

          // Only draw if visible
          if (drawY >= offsetY - cellSize) {
            this.drawCell(drawX, drawY, piece.color);
          }
        }
      }
    }
  }

  private drawGhostPiece(piece: Tetromino, ghostY: number): void {
    const { ctx, config } = this;
    const { cellSize, boardX, boardY } = config;

    ctx.globalAlpha = 0.3;

    for (let py = 0; py < piece.shape.length; py++) {
      for (let px = 0; px < piece.shape[py].length; px++) {
        if (piece.shape[py][px]) {
          const drawX = boardX + (piece.position.x + px) * cellSize;
          const drawY = boardY + (ghostY + py - 2) * cellSize;

          if (drawY >= boardY) {
            this.drawCell(drawX, drawY, piece.color, true);
          }
        }
      }
    }

    ctx.globalAlpha = 1;
  }

  private drawCell(x: number, y: number, color: string, isGhost: boolean = false): void {
    const { ctx, config } = this;
    const { cellSize } = config;
    const padding = 1;

    // Main cell color
    ctx.fillStyle = color;
    ctx.fillRect(x + padding, y + padding, cellSize - padding * 2, cellSize - padding * 2);

    if (!isGhost) {
      // Highlight (top-left)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.fillRect(x + padding, y + padding, cellSize - padding * 2, 3);
      ctx.fillRect(x + padding, y + padding, 3, cellSize - padding * 2);

      // Shadow (bottom-right)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.fillRect(x + padding, y + cellSize - padding - 3, cellSize - padding * 2, 3);
      ctx.fillRect(x + cellSize - padding - 3, y + padding, 3, cellSize - padding * 2);
    }
  }

  private drawUI(stats: GameStats): void {
    const { ctx, config } = this;
    const { cellSize, boardX, boardY } = config;

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';

    const leftPanelX = 30;
    const rightPanelX = boardX + BOARD_WIDTH * cellSize + 30;

    // Hold piece (left side)
    ctx.fillText('HOLD', leftPanelX, boardY + 20);
    this.drawPiecePreview(stats.holdPiece, leftPanelX, boardY + 30, !stats.canHold);

    // Next pieces (right side)
    ctx.fillText('NEXT', rightPanelX, boardY + 20);
    let previewY = boardY + 30;
    for (let i = 0; i < stats.nextPieces.length; i++) {
      this.drawPiecePreview(stats.nextPieces[i], rightPanelX, previewY);
      previewY += 80;
    }

    // Score display (right side, below next)
    const scoreY = previewY + 40;
    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#888';
    ctx.fillText('SCORE', rightPanelX, scoreY);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px "Segoe UI", Arial, sans-serif';
    ctx.fillText(stats.score.toLocaleString(), rightPanelX, scoreY + 30);

    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#888';
    ctx.fillText('LEVEL', rightPanelX, scoreY + 70);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px "Segoe UI", Arial, sans-serif';
    ctx.fillText(stats.level.toString(), rightPanelX, scoreY + 100);

    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#888';
    ctx.fillText('LINES', rightPanelX, scoreY + 140);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px "Segoe UI", Arial, sans-serif';
    ctx.fillText(stats.lines.toString(), rightPanelX, scoreY + 170);

    // Controls hint (bottom)
    ctx.font = '12px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#666';
    const controlsY = this.canvas.height - 60;
    ctx.fillText('Controls:', leftPanelX, controlsY);
    ctx.fillText('Arrow Keys / WASD - Move', leftPanelX, controlsY + 15);
    ctx.fillText('Up / X - Rotate CW | Z - Rotate CCW', leftPanelX, controlsY + 30);
    ctx.fillText('Space - Hard Drop | C - Hold | P - Pause', leftPanelX, controlsY + 45);
  }

  private drawPiecePreview(type: TetrominoType | null, x: number, y: number, dimmed: boolean = false): void {
    const { ctx } = this;
    const previewCellSize = 20;

    // Background box
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(x, y, previewCellSize * 4 + 10, previewCellSize * 3 + 10);
    ctx.strokeStyle = '#2a2a4e';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, previewCellSize * 4 + 10, previewCellSize * 3 + 10);

    if (!type) return;

    const shape = TETROMINO_SHAPES[type][0];
    const color = PIECE_COLORS[type];

    if (dimmed) {
      ctx.globalAlpha = 0.3;
    }

    // Center the piece in preview box
    const pieceWidth = shape[0].length;
    const pieceHeight = shape.length;
    const offsetX = x + 5 + (4 - pieceWidth) * previewCellSize / 2;
    const offsetY = y + 5 + (3 - pieceHeight) * previewCellSize / 2;

    for (let py = 0; py < shape.length; py++) {
      for (let px = 0; px < shape[py].length; px++) {
        if (shape[py][px]) {
          const cellX = offsetX + px * previewCellSize;
          const cellY = offsetY + py * previewCellSize;

          ctx.fillStyle = color;
          ctx.fillRect(cellX + 1, cellY + 1, previewCellSize - 2, previewCellSize - 2);
        }
      }
    }

    if (dimmed) {
      ctx.globalAlpha = 1;
    }
  }

  private drawPauseOverlay(): void {
    const { ctx, canvas } = this;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 48px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2);

    ctx.font = '20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Press P or ESC to resume', canvas.width / 2, canvas.height / 2 + 40);

    ctx.textAlign = 'left';
  }

  private drawGameOverOverlay(finalScore: number): void {
    const { ctx, canvas } = this;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#ff4444';
    ctx.font = 'bold 48px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 40);

    ctx.fillStyle = '#fff';
    ctx.font = '24px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`Final Score: ${finalScore.toLocaleString()}`, canvas.width / 2, canvas.height / 2 + 20);

    ctx.font = '20px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#888';
    ctx.fillText('Press ENTER to play again', canvas.width / 2, canvas.height / 2 + 70);

    ctx.textAlign = 'left';
  }

  private drawLineClearAnimation(): void {
    if (!this.lineClearAnimation) return;

    const { ctx, config } = this;
    const { cellSize, boardX, boardY } = config;
    const { lines, progress } = this.lineClearAnimation;

    // Flash effect
    const flash = Math.sin(progress * Math.PI * 4) * 0.5 + 0.5;
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.5})`;

    for (const lineY of lines) {
      // Adjust for buffer zone
      const drawY = boardY + (lineY - 2) * cellSize;
      if (drawY >= boardY) {
        ctx.fillRect(boardX, drawY, BOARD_WIDTH * cellSize, cellSize);
      }
    }

    // Update progress
    this.lineClearAnimation.progress += 0.05;
    if (this.lineClearAnimation.progress >= 1) {
      this.lineClearAnimation = null;
    }
  }

  // Public methods for triggering effects
  public triggerLineClear(lines: number[]): void {
    this.lineClearAnimation = { lines, progress: 0 };
  }

  public triggerScreenShake(intensity: number = 5, duration: number = 200): void {
    this.screenShake = {
      intensity,
      duration,
      startTime: performance.now(),
    };
  }

  public resize(width: number, height: number): void {
    this.canvas.width = width;
    this.canvas.height = height;

    // Recalculate board position to center it
    const boardWidth = BOARD_WIDTH * this.config.cellSize;
    this.config.boardX = (width - boardWidth) / 2;
    this.config.boardY = (height - BOARD_HEIGHT * this.config.cellSize) / 2;
  }
}
