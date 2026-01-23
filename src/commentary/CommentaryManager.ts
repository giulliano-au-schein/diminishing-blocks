// Commentary Manager - Coordinates commentary generation and TTS playback
// Handles rate limiting and prioritization of comments
// Supports Chatterbox TTS (voice cloning) with Web Speech API fallback
// Now with pre-generated audio playback for zero-latency commentary

import { UnifiedTTSEngine, TTSProvider } from './UnifiedTTSEngine';
import { CommentaryEngine, MoveType, GameContext } from './CommentaryEngine';
import type { ProgressCallback } from './CommentaryCache';
import { GameEvent } from '../core/GameEngine';

export type { ProgressCallback };

export interface CommentaryManagerConfig {
  enabled: boolean;
  minInterval: number;      // Minimum ms between comments
  provider: 'ollama' | 'anthropic' | 'auto';
  ollamaEndpoint: string;
  ollamaModel: string;
  anthropicApiKey: string;
  ttsProvider: TTSProvider;
  chatterboxServerUrl: string;
  voiceReferenceAudio: string;
  ttsRate: number;
  ttsVolume: number;
}

const DEFAULT_CONFIG: CommentaryManagerConfig = {
  enabled: true,
  minInterval: 3000,        // 3 seconds between comments
  provider: 'auto',         // Auto-detect: prefer local, fallback to cloud
  ollamaEndpoint: 'http://localhost:11434',
  ollamaModel: 'qwen2.5:latest',
  anthropicApiKey: '',
  ttsProvider: 'auto',      // Auto-detect: prefer Chatterbox, fallback to Web Speech
  chatterboxServerUrl: 'http://localhost:8000',
  voiceReferenceAudio: '/src/audio/voice.mp3',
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
  private tts: UnifiedTTSEngine;
  private commentary: CommentaryEngine;
  private config: CommentaryManagerConfig;
  private lastCommentTime: number = 0;
  private pendingComment: Promise<void> | null = null;
  private currentPreGenAudio: HTMLAudioElement | null = null;
  private gameContext: GameContext = {
    score: 0,
    level: 1,
    lines: 0,
    combo: 0,
    stackHeight: 0,
  };

  constructor(config: Partial<CommentaryManagerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    // Initialize unified TTS engine with Chatterbox + Web Speech fallback
    this.tts = new UnifiedTTSEngine({
      provider: this.config.ttsProvider,
      chatterbox: {
        serverUrl: this.config.chatterboxServerUrl,
        referenceAudioPath: this.config.voiceReferenceAudio,
        volume: this.config.ttsVolume,
        useTurbo: true,
      },
      webSpeech: {
        rate: this.config.ttsRate,
        volume: this.config.ttsVolume,
      },
      volume: this.config.ttsVolume,
    });

    this.commentary = new CommentaryEngine({
      provider: this.config.provider,
      ollamaEndpoint: this.config.ollamaEndpoint,
      ollamaModel: this.config.ollamaModel,
      anthropicApiKey: this.config.anthropicApiKey,
    });

    // Pass Chatterbox config to commentary engine for audio pre-generation
    this.commentary.setChatterboxConfig(
      this.config.chatterboxServerUrl,
      this.config.voiceReferenceAudio
    );
  }

  // Provider configuration
  public setProvider(provider: 'ollama' | 'anthropic' | 'auto'): void {
    this.config.provider = provider;
    this.commentary.setProvider(provider);
  }

  public setOllamaConfig(endpoint: string, model: string): void {
    this.config.ollamaEndpoint = endpoint;
    this.config.ollamaModel = model;
    this.commentary.setOllamaConfig(endpoint, model);
  }

  public setAnthropicApiKey(apiKey: string): void {
    this.config.anthropicApiKey = apiKey;
    this.commentary.setAnthropicApiKey(apiKey);
  }

  // For backwards compatibility
  public setApiKey(apiKey: string): void {
    this.setAnthropicApiKey(apiKey);
  }

  public setEnabled(enabled: boolean): void {
    this.config.enabled = enabled;
    if (!enabled) {
      this.tts.stop();
    }
  }

  public setAIEnabled(enabled: boolean): void {
    // When AI is disabled, we just use fallback responses
    // This is handled automatically by the CommentaryEngine
    this.config.enabled = enabled;
  }

  public updateContext(context: Partial<GameContext>): void {
    this.gameContext = { ...this.gameContext, ...context };
  }

  // Get current provider status
  public async getProviderStatus(): Promise<{
    ollama: boolean;
    anthropic: boolean;
    preferred: string;
    active: string | null;
  }> {
    return this.commentary.getStatus();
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
        // Get commentary with optional pre-generated audio
        const result = await this.commentary.generateCommentWithAudio(moveType, this.gameContext);

        // Priority speak for important events
        const isPriority = EVENT_PRIORITY[moveType] >= 70;

        // Only play pre-generated audio (no live TTS fallback)
        if (result.audioBlob) {
          console.log(`Playing pre-generated audio for ${moveType}`);
          await this.playPreGeneratedAudio(result.audioBlob, isPriority);
        } else if (result.text) {
          // No audio available - skip commentary silently
          console.log(`No pre-generated audio for ${moveType}, skipping`);
        }
      } catch (error) {
        console.error('Commentary error:', error);
      } finally {
        this.pendingComment = null;
      }
    })();
  }

  // Play pre-generated audio blob directly
  private async playPreGeneratedAudio(audioBlob: Blob, priority: boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      // Stop current audio if priority
      if (priority) {
        this.tts.stop();
        if (this.currentPreGenAudio) {
          this.currentPreGenAudio.pause();
          this.currentPreGenAudio = null;
        }
      }

      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      audio.volume = this.config.ttsVolume;

      this.currentPreGenAudio = audio;

      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        this.currentPreGenAudio = null;
        resolve();
      };

      audio.onerror = (error) => {
        URL.revokeObjectURL(audioUrl);
        this.currentPreGenAudio = null;
        console.error('Pre-generated audio playback error:', error);
        reject(error);
      };

      audio.play().catch((err) => {
        URL.revokeObjectURL(audioUrl);
        this.currentPreGenAudio = null;
        console.error('Pre-generated audio play failed:', err);
        reject(err);
      });
    });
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
    // Also stop any pre-generated audio playback
    if (this.currentPreGenAudio) {
      this.currentPreGenAudio.pause();
      this.currentPreGenAudio = null;
    }
  }

  public isTTSAvailable(): boolean {
    return this.tts.isAvailable();
  }

  // Get available TTS voices for settings (Web Speech only)
  public getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.tts.getAvailableVoices();
  }

  public setVoice(voiceName: string): boolean {
    return this.tts.setVoice(voiceName);
  }

  public setTTSConfig(rate: number, volume: number): void {
    this.tts.setWebSpeechConfig({ rate, volume });
    this.tts.setVolume(volume);
  }

  // Chatterbox TTS configuration
  public setTTSProvider(provider: TTSProvider): void {
    this.config.ttsProvider = provider;
    this.tts.setProvider(provider);
  }

  public setChatterboxConfig(serverUrl: string, referenceAudio?: string): void {
    this.config.chatterboxServerUrl = serverUrl;
    if (referenceAudio) {
      this.config.voiceReferenceAudio = referenceAudio;
    }
    // Update TTS engine config for live generation fallback
    this.tts.setChatterboxConfig({
      serverUrl,
      referenceAudioPath: referenceAudio || this.config.voiceReferenceAudio,
    });
    // Update commentary engine config for pre-generation
    this.commentary.setChatterboxConfig(serverUrl, referenceAudio || this.config.voiceReferenceAudio);
  }

  public async getTTSProviderStatus(): Promise<{
    chatterbox: boolean;
    webSpeech: boolean;
    active: TTSProvider | null;
    configured: TTSProvider;
  }> {
    return this.tts.getProviderStatus();
  }

  // Pre-generate Trump-style commentary with progress callback
  public async pregenerateCommentary(onProgress?: ProgressCallback): Promise<boolean> {
    return this.commentary.pregenerateCommentary(onProgress);
  }

  // Check if commentary cache is ready
  public isCacheReady(): boolean {
    return this.commentary.isCacheReady();
  }

  // Check if currently generating commentary
  public isGenerating(): boolean {
    return this.commentary.isGenerating();
  }

  // Check if pre-generated audio is available
  public hasCachedAudio(): boolean {
    return this.commentary.hasCachedAudio();
  }

  // Reset pre-generated audio for new game
  public resetForNewGame(): void {
    this.commentary.resetPreGeneratedAudio();
    console.log('CommentaryManager: Reset for new game');
  }

  // Get pre-generated audio stats
  public getPreGeneratedStats(): { total: number; used: number; remaining: number } | null {
    return this.commentary.getPreGeneratedStats();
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
