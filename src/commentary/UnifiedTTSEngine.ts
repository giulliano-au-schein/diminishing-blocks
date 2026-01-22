// Unified TTS Engine - Manages multiple TTS backends with automatic fallback
// Priority: Chatterbox (voice cloning) > Web Speech API (browser built-in)

import { ChatterboxTTSEngine, ChatterboxConfig } from './ChatterboxTTS';
import { TTSEngine, TTSConfig } from './TTSEngine';

export type TTSProvider = 'chatterbox' | 'webspeech' | 'auto';

export interface UnifiedTTSConfig {
  provider: TTSProvider;
  chatterbox: Partial<ChatterboxConfig>;
  webSpeech: Partial<TTSConfig>;
  volume: number;
}

const DEFAULT_CONFIG: UnifiedTTSConfig = {
  provider: 'auto',
  chatterbox: {
    serverUrl: 'http://localhost:8000',
    referenceAudioPath: '/src/audio/voice.mp3',
    useTurbo: true,
  },
  webSpeech: {
    rate: 1.1,
    pitch: 0.9,
  },
  volume: 0.8,
};

export class UnifiedTTSEngine {
  private config: UnifiedTTSConfig;
  private chatterboxEngine: ChatterboxTTSEngine;
  private webSpeechEngine: TTSEngine;
  private activeProvider: TTSProvider | null = null;
  private isInitialized: boolean = false;

  constructor(config: Partial<UnifiedTTSConfig> = {}) {
    this.config = {
      ...DEFAULT_CONFIG,
      ...config,
      chatterbox: { ...DEFAULT_CONFIG.chatterbox, ...config.chatterbox },
      webSpeech: { ...DEFAULT_CONFIG.webSpeech, ...config.webSpeech },
    };

    // Apply volume to both engines
    this.config.chatterbox.volume = this.config.volume;
    this.config.webSpeech.volume = this.config.volume;

    this.chatterboxEngine = new ChatterboxTTSEngine(this.config.chatterbox);
    this.webSpeechEngine = new TTSEngine(this.config.webSpeech);

    this.detectActiveProvider();
  }

  private async detectActiveProvider(): Promise<void> {
    if (this.config.provider !== 'auto') {
      this.activeProvider = this.config.provider;
      this.isInitialized = true;
      console.log(`UnifiedTTS: Using configured provider: ${this.activeProvider}`);
      return;
    }

    // Auto-detect: prefer Chatterbox if available
    const chatterboxAvailable = await this.chatterboxEngine.isAvailable();

    if (chatterboxAvailable) {
      this.activeProvider = 'chatterbox';
      console.log('UnifiedTTS: Chatterbox server detected, using voice cloning');
    } else if ('speechSynthesis' in window) {
      // Web Speech API exists in browser - use it even if voices haven't loaded yet
      // The TTSEngine will queue speech until voices are ready
      this.activeProvider = 'webspeech';
      console.log('UnifiedTTS: Using Web Speech API');
    } else {
      this.activeProvider = null;
      console.warn('UnifiedTTS: No TTS provider available');
    }

    this.isInitialized = true;
  }

  public async speak(text: string, priority: boolean = false): Promise<void> {
    if (!this.isInitialized) {
      await this.detectActiveProvider();
    }

    if (this.activeProvider === 'chatterbox') {
      // Try Chatterbox first
      const isAvailable = await this.chatterboxEngine.isAvailable();
      if (isAvailable) {
        await this.chatterboxEngine.speak(text, priority);
        return;
      }

      // Chatterbox became unavailable, fall back to Web Speech
      console.log('UnifiedTTS: Chatterbox unavailable, falling back to Web Speech');
      if (this.webSpeechEngine.isAvailable()) {
        this.webSpeechEngine.speak(text, priority);
      }
    } else if (this.activeProvider === 'webspeech') {
      this.webSpeechEngine.speak(text, priority);
    }
    // If no provider, silently skip
  }

  public stop(): void {
    this.chatterboxEngine.stop();
    this.webSpeechEngine.stop();
  }

  public isAvailable(): boolean {
    return this.activeProvider !== null;
  }

  public getActiveProvider(): TTSProvider | null {
    return this.activeProvider;
  }

  public async getProviderStatus(): Promise<{
    chatterbox: boolean;
    webSpeech: boolean;
    active: TTSProvider | null;
    configured: TTSProvider;
  }> {
    const chatterboxAvailable = await this.chatterboxEngine.isAvailable();
    const webSpeechAvailable = this.webSpeechEngine.isAvailable();

    return {
      chatterbox: chatterboxAvailable,
      webSpeech: webSpeechAvailable,
      active: this.activeProvider,
      configured: this.config.provider,
    };
  }

  public setProvider(provider: TTSProvider): void {
    this.config.provider = provider;
    this.isInitialized = false;
    this.detectActiveProvider();
  }

  public setVolume(volume: number): void {
    this.config.volume = Math.max(0, Math.min(1, volume));
    this.chatterboxEngine.setVolume(this.config.volume);
    this.webSpeechEngine.setConfig({ volume: this.config.volume });
  }

  public getVolume(): number {
    return this.config.volume;
  }

  public setChatterboxConfig(config: Partial<ChatterboxConfig>): void {
    this.chatterboxEngine.setConfig(config);
    this.isInitialized = false;
    this.detectActiveProvider();
  }

  public setWebSpeechConfig(config: Partial<TTSConfig>): void {
    this.webSpeechEngine.setConfig(config);
  }

  // Expose Web Speech specific methods for backwards compatibility
  public getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.webSpeechEngine.getAvailableVoices();
  }

  public setVoice(voiceName: string): boolean {
    return this.webSpeechEngine.setVoice(voiceName);
  }
}
