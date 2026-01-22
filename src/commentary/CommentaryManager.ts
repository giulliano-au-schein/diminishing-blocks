// Commentary Manager - Coordinates commentary generation and TTS playback
// Handles rate limiting and prioritization of comments

import { TTSEngine } from './TTSEngine';
import { CommentaryEngine, MoveType, GameContext } from './CommentaryEngine';
import { GameEvent } from '../core/GameEngine';

export interface CommentaryManagerConfig {
  enabled: boolean;
  minInterval: number;      // Minimum ms between comments
  aiEnabled: boolean;
  apiKey: string;
  ttsRate: number;
  ttsVolume: number;
}

const DEFAULT_CONFIG: CommentaryManagerConfig = {
  enabled: true,
  minInterval: 3000,        // 3 seconds between comments
  aiEnabled: true,
  apiKey: '',
  ttsRate: 1.1,
  ttsVolume: 0.8,
};

// Priority levels for different events (higher = more likely to comment)
const EVENT_PRIORITY: Record<MoveType, number> = {
  gameOver: 100,    // Always comment
  tetris: 90,       // Almost always
  nearDeath: 80,    // High priority
  levelUp: 70,
  triple: 60,
  combo: 55,
  double: 40,
  single: 20,       // Low priority, often skipped
  hardDrop: 15,
  hold: 10,
  slowPlay: 30,
};

export class CommentaryManager {
  private tts: TTSEngine;
  private commentary: CommentaryEngine;
  private config: CommentaryManagerConfig;
  private lastCommentTime: number = 0;
  private pendingComment: Promise<void> | null = null;
  private gameContext: GameContext = {
    score: 0,
    level: 1,
    lines: 0,
    combo: 0,
    stackHeight: 0,
  };

  constructor(config: Partial<CommentaryManagerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    this.tts = new TTSEngine({
      rate: this.config.ttsRate,
      volume: this.config.ttsVolume,
    });

    this.commentary = new CommentaryEngine({
      apiKey: this.config.apiKey,
      useAI: this.config.aiEnabled,
    });
  }

  public setApiKey(apiKey: string): void {
    this.config.apiKey = apiKey;
    this.commentary.setApiKey(apiKey);
  }

  public setEnabled(enabled: boolean): void {
    this.config.enabled = enabled;
    if (!enabled) {
      this.tts.stop();
    }
  }

  public setAIEnabled(enabled: boolean): void {
    this.config.aiEnabled = enabled;
    this.commentary.setUseAI(enabled);
  }

  public updateContext(context: Partial<GameContext>): void {
    this.gameContext = { ...this.gameContext, ...context };
  }

  // Main method to handle game events
  public async handleGameEvent(event: GameEvent): Promise<void> {
    if (!this.config.enabled) return;

    const moveType = this.eventToMoveType(event);
    if (!moveType) return;

    // Check if we should comment based on priority and rate limiting
    if (!this.shouldComment(moveType)) return;

    // Generate and speak comment
    await this.generateAndSpeak(moveType);
  }

  private eventToMoveType(event: GameEvent): MoveType | null {
    switch (event.type) {
      case 'lineClear':
        if (event.lines === 1) return 'single';
        if (event.lines === 2) return 'double';
        if (event.lines === 3) return 'triple';
        if (event.lines === 4) return 'tetris';
        return null;

      case 'hardDrop':
        return 'hardDrop';

      case 'hold':
        return 'hold';

      case 'gameOver':
        return 'gameOver';

      case 'levelUp':
        return 'levelUp';

      default:
        return null;
    }
  }

  private shouldComment(moveType: MoveType): boolean {
    const now = performance.now();
    const timeSinceLastComment = now - this.lastCommentTime;
    const priority = EVENT_PRIORITY[moveType];

    // Always comment on game over
    if (moveType === 'gameOver') {
      return true;
    }

    // Check minimum interval
    if (timeSinceLastComment < this.config.minInterval) {
      // Allow high-priority events to override
      if (priority >= 70) {
        return true;
      }
      return false;
    }

    // Random chance based on priority (higher priority = more likely)
    // Priority 100 = 100% chance, Priority 20 = 20% chance
    const chance = priority / 100;
    return Math.random() < chance;
  }

  private async generateAndSpeak(moveType: MoveType): Promise<void> {
    // Don't queue multiple comments
    if (this.pendingComment) return;

    this.lastCommentTime = performance.now();

    this.pendingComment = (async () => {
      try {
        const comment = await this.commentary.generateComment(moveType, this.gameContext);

        // Priority speak for important events
        const isPriority = EVENT_PRIORITY[moveType] >= 70;
        this.tts.speak(comment, isPriority);

        console.log(`Commentary [${moveType}]: "${comment}"`);
      } catch (error) {
        console.error('Commentary error:', error);
      } finally {
        this.pendingComment = null;
      }
    })();
  }

  // Check for near-death situation
  public checkStackHeight(height: number): void {
    this.gameContext.stackHeight = height;

    // Trigger near-death commentary when stack is very high
    if (height >= 16 && Math.random() < 0.3) {
      this.generateAndSpeak('nearDeath');
    }
  }

  // Manual trigger for slow play detection
  public triggerSlowPlay(): void {
    this.generateAndSpeak('slowPlay');
  }

  public stop(): void {
    this.tts.stop();
  }

  public isAIEnabled(): boolean {
    return this.commentary.isAIEnabled();
  }

  public isTTSAvailable(): boolean {
    return this.tts.isAvailable();
  }

  // Get available TTS voices for settings
  public getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.tts.getAvailableVoices();
  }

  public setVoice(voiceName: string): boolean {
    return this.tts.setVoice(voiceName);
  }

  public setTTSConfig(rate: number, volume: number): void {
    this.tts.setConfig({ rate, volume });
  }
}

// Singleton instance
let commentaryManager: CommentaryManager | null = null;

export function getCommentaryManager(config?: Partial<CommentaryManagerConfig>): CommentaryManager {
  if (!commentaryManager) {
    commentaryManager = new CommentaryManager(config);
  }
  return commentaryManager;
}
