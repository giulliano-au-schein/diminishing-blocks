// Text-to-Speech Engine using Web Speech API
// Provides immediate voice synthesis for commentary

export interface TTSConfig {
  rate: number;      // Speech rate (0.1 - 10, default 1)
  pitch: number;     // Pitch (0 - 2, default 1)
  volume: number;    // Volume (0 - 1, default 1)
  voiceName?: string; // Preferred voice name
}

const DEFAULT_CONFIG: TTSConfig = {
  rate: 1.1,    // Slightly faster for snappy delivery
  pitch: 0.9,   // Slightly lower for attitude
  volume: 0.8,
};

export class TTSEngine {
  private synthesis: SpeechSynthesis;
  private config: TTSConfig;
  private selectedVoice: SpeechSynthesisVoice | null = null;
  private isReady: boolean = false;
  private queue: string[] = [];
  private isSpeaking: boolean = false;

  constructor(config: Partial<TTSConfig> = {}) {
    this.synthesis = window.speechSynthesis;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.initVoices();
  }

  private initVoices(): void {
    // Voices may not be immediately available
    const loadVoices = () => {
      const voices = this.synthesis.getVoices();
      if (voices.length > 0) {
        this.selectBestVoice(voices);
        const wasReady = this.isReady;
        this.isReady = true;

        // Process any queued speech now that voices are loaded
        if (!wasReady && this.queue.length > 0) {
          console.log('TTS: Voices loaded, processing queued speech');
          this.processQueue();
        }
      }
    };

    loadVoices();

    // Chrome loads voices asynchronously
    if (this.synthesis.onvoiceschanged !== undefined) {
      this.synthesis.onvoiceschanged = loadVoices;
    }
  }

  private selectBestVoice(voices: SpeechSynthesisVoice[]): void {
    // Preference order for snarky commentator voice
    const preferredVoices = [
      'Google UK English Male',
      'Google US English',
      'Alex',
      'Daniel',
      'Samantha',
      'Microsoft David',
      'Microsoft Mark',
    ];

    // Try to find a preferred voice
    for (const preferred of preferredVoices) {
      const found = voices.find(v => v.name.includes(preferred));
      if (found) {
        this.selectedVoice = found;
        console.log(`TTS: Selected voice "${found.name}"`);
        return;
      }
    }

    // Fallback: find any English voice
    const englishVoice = voices.find(v => v.lang.startsWith('en'));
    if (englishVoice) {
      this.selectedVoice = englishVoice;
      console.log(`TTS: Fallback to "${englishVoice.name}"`);
      return;
    }

    // Ultimate fallback: first available voice
    if (voices.length > 0) {
      this.selectedVoice = voices[0];
      console.log(`TTS: Using default voice "${voices[0].name}"`);
    }
  }

  public speak(text: string, priority: boolean = false): void {
    if (priority) {
      // Cancel current speech and speak immediately
      this.synthesis.cancel();
      this.queue = [];
      if (this.isReady) {
        this.speakImmediate(text);
      } else {
        // Queue for when voices load
        this.queue.push(text);
        console.log('TTS: Queued priority speech until voices load');
      }
    } else {
      // Add to queue
      this.queue.push(text);
      if (this.isReady) {
        this.processQueue();
      }
      // If not ready, processQueue will be called when voices load
    }
  }

  private speakImmediate(text: string): void {
    const utterance = new SpeechSynthesisUtterance(text);

    if (this.selectedVoice) {
      utterance.voice = this.selectedVoice;
    }

    utterance.rate = this.config.rate;
    utterance.pitch = this.config.pitch;
    utterance.volume = this.config.volume;

    utterance.onstart = () => {
      this.isSpeaking = true;
    };

    utterance.onend = () => {
      this.isSpeaking = false;
      this.processQueue();
    };

    utterance.onerror = (event) => {
      console.error('TTS error:', event.error);
      this.isSpeaking = false;
      this.processQueue();
    };

    this.synthesis.speak(utterance);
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
    this.synthesis.cancel();
    this.queue = [];
    this.isSpeaking = false;
  }

  public setConfig(config: Partial<TTSConfig>): void {
    this.config = { ...this.config, ...config };
  }

  public getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.synthesis.getVoices();
  }

  public setVoice(voiceName: string): boolean {
    const voices = this.synthesis.getVoices();
    const voice = voices.find(v => v.name === voiceName);
    if (voice) {
      this.selectedVoice = voice;
      return true;
    }
    return false;
  }

  public isAvailable(): boolean {
    return 'speechSynthesis' in window && this.isReady;
  }
}
