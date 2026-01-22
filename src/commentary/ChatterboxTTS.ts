// Chatterbox TTS Engine - Voice cloning TTS using local Chatterbox server
// Uses reference audio (voice.mp3) for voice cloning
// Falls back to Web Speech API if server unavailable

export interface ChatterboxConfig {
  serverUrl: string;
  referenceAudioPath: string;
  volume: number;
  useTurbo: boolean;
}

const DEFAULT_CONFIG: ChatterboxConfig = {
  serverUrl: 'http://localhost:8000',
  referenceAudioPath: '/src/audio/voice.mp3',
  volume: 0.8,
  useTurbo: true,
};

export class ChatterboxTTSEngine {
  private config: ChatterboxConfig;
  private isServerAvailable: boolean = false;
  private lastAvailabilityCheck: number = 0;
  private queue: string[] = [];
  private isSpeaking: boolean = false;
  private currentAudio: HTMLAudioElement | null = null;
  private referenceAudioBlob: Blob | null = null;

  constructor(config: Partial<ChatterboxConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.checkServerAvailability();
    this.loadReferenceAudio();
  }

  private async loadReferenceAudio(): Promise<void> {
    try {
      const response = await fetch(this.config.referenceAudioPath);
      if (response.ok) {
        this.referenceAudioBlob = await response.blob();
        console.log('Chatterbox: Reference audio loaded successfully');
      }
    } catch (error) {
      console.warn('Chatterbox: Could not load reference audio:', error);
    }
  }

  private async checkServerAvailability(): Promise<boolean> {
    const now = Date.now();
    // Cache availability for 30 seconds
    if (now - this.lastAvailabilityCheck < 30000) {
      return this.isServerAvailable;
    }

    this.lastAvailabilityCheck = now;

    try {
      const response = await fetch(`${this.config.serverUrl}/docs`, {
        method: 'HEAD',
        signal: AbortSignal.timeout(2000),
      });
      this.isServerAvailable = response.ok;
    } catch {
      // Try alternative health endpoint
      try {
        const response = await fetch(`${this.config.serverUrl}/api/ui/initial-data`, {
          method: 'GET',
          signal: AbortSignal.timeout(2000),
        });
        this.isServerAvailable = response.ok;
      } catch {
        this.isServerAvailable = false;
      }
    }

    console.log(`Chatterbox: Server ${this.isServerAvailable ? 'available' : 'not available'} at ${this.config.serverUrl}`);
    return this.isServerAvailable;
  }

  public async speak(text: string, priority: boolean = false): Promise<void> {
    if (priority) {
      this.stop();
      this.queue = [];
      await this.speakImmediate(text);
    } else {
      this.queue.push(text);
      this.processQueue();
    }
  }

  private async speakImmediate(text: string): Promise<void> {
    // Check server availability
    const serverAvailable = await this.checkServerAvailability();

    if (!serverAvailable || !this.referenceAudioBlob) {
      console.log('Chatterbox: Server unavailable, skipping TTS');
      this.isSpeaking = false;
      this.processQueue();
      return;
    }

    this.isSpeaking = true;

    try {
      const audioBlob = await this.generateSpeech(text);
      if (audioBlob) {
        await this.playAudio(audioBlob);
      }
    } catch (error) {
      console.error('Chatterbox TTS error:', error);
    } finally {
      this.isSpeaking = false;
      this.processQueue();
    }
  }

  private async generateSpeech(text: string): Promise<Blob | null> {
    if (!this.referenceAudioBlob) {
      console.warn('Chatterbox: No reference audio available');
      return null;
    }

    try {
      const formData = new FormData();
      formData.append('text', text);
      formData.append('voice_mode', 'clone');
      formData.append('reference_audio', this.referenceAudioBlob, 'voice.mp3');

      if (this.config.useTurbo) {
        formData.append('engine', 'turbo');
      }

      const response = await fetch(`${this.config.serverUrl}/tts`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`TTS request failed: ${response.status}`);
      }

      const audioBlob = await response.blob();
      return audioBlob;
    } catch (error) {
      console.error('Chatterbox: Speech generation failed:', error);
      return null;
    }
  }

  private async playAudio(audioBlob: Blob): Promise<void> {
    return new Promise((resolve, reject) => {
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);

      audio.volume = this.config.volume;
      this.currentAudio = audio;

      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        this.currentAudio = null;
        resolve();
      };

      audio.onerror = (error) => {
        URL.revokeObjectURL(audioUrl);
        this.currentAudio = null;
        reject(error);
      };

      audio.play().catch(reject);
    });
  }

  private processQueue(): void {
    if (this.isSpeaking || this.queue.length === 0) {
      return;
    }

    const text = this.queue.shift();
    if (text) {
      this.speakImmediate(text);
    }
  }

  public stop(): void {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
    }
    this.queue = [];
    this.isSpeaking = false;
  }

  public async isAvailable(): Promise<boolean> {
    return this.checkServerAvailability();
  }

  public setConfig(config: Partial<ChatterboxConfig>): void {
    this.config = { ...this.config, ...config };

    // Reload reference audio if path changed
    if (config.referenceAudioPath) {
      this.loadReferenceAudio();
    }

    // Recheck server if URL changed
    if (config.serverUrl) {
      this.lastAvailabilityCheck = 0;
      this.checkServerAvailability();
    }
  }

  public setVolume(volume: number): void {
    this.config.volume = Math.max(0, Math.min(1, volume));
    if (this.currentAudio) {
      this.currentAudio.volume = this.config.volume;
    }
  }

  public getVolume(): number {
    return this.config.volume;
  }

  public getServerUrl(): string {
    return this.config.serverUrl;
  }

  public setServerUrl(url: string): void {
    this.config.serverUrl = url;
    this.lastAvailabilityCheck = 0;
    this.checkServerAvailability();
  }
}
