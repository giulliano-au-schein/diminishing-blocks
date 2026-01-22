// Sound Manager for Tetris
// Handles game audio using Web Audio API with procedurally generated sounds

export class SoundManager {
  private audioContext: AudioContext | null = null;
  private masterVolume: number = 0.3;
  private muted: boolean = false;

  constructor() {
    // AudioContext will be created on first user interaction
  }

  private ensureContext(): AudioContext | null {
    if (!this.audioContext) {
      try {
        this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      } catch (e) {
        console.warn('Web Audio API not supported');
        return null;
      }
    }
    return this.audioContext;
  }

  private playTone(
    frequency: number,
    duration: number,
    type: OscillatorType = 'square',
    volume: number = 1
  ): void {
    if (this.muted) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.type = type;
    oscillator.frequency.value = frequency;

    const now = ctx.currentTime;
    const effectiveVolume = this.masterVolume * volume;

    gainNode.gain.setValueAtTime(effectiveVolume, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  public playNoise(duration: number, volume: number = 0.5): void {
    if (this.muted) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    const gainNode = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    noise.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.value = 1000;

    noise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(ctx.destination);

    const now = ctx.currentTime;
    const effectiveVolume = this.masterVolume * volume;

    gainNode.gain.setValueAtTime(effectiveVolume, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.start(now);
    noise.stop(now + duration);
  }

  // Game sound effects
  public playMove(): void {
    this.playTone(200, 0.05, 'square', 0.2);
  }

  public playRotate(): void {
    this.playTone(300, 0.08, 'square', 0.3);
  }

  public playDrop(): void {
    this.playTone(150, 0.1, 'square', 0.4);
  }

  public playHardDrop(): void {
    this.playTone(100, 0.15, 'square', 0.5);
    setTimeout(() => this.playTone(80, 0.1, 'square', 0.3), 50);
  }

  public playLock(): void {
    this.playTone(180, 0.1, 'triangle', 0.4);
  }

  public playLineClear(lines: number): void {
    if (lines === 4) {
      // Tetris! Special sound
      this.playTetris();
    } else {
      // Regular line clear
      const baseFreq = 400 + lines * 100;
      this.playTone(baseFreq, 0.15, 'square', 0.5);
      setTimeout(() => this.playTone(baseFreq * 1.25, 0.15, 'square', 0.4), 80);
      setTimeout(() => this.playTone(baseFreq * 1.5, 0.2, 'square', 0.3), 160);
    }
  }

  public playTetris(): void {
    // Exciting ascending arpeggio for Tetris
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, 0.2, 'square', 0.5), i * 80);
    });
  }

  public playLevelUp(): void {
    const notes = [440, 554.37, 659.25, 880]; // A4, C#5, E5, A5
    notes.forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, 0.15, 'triangle', 0.4), i * 100);
    });
  }

  public playGameOver(): void {
    // Descending sad sound
    const notes = [392, 349.23, 311.13, 261.63]; // G4, F4, D#4, C4
    notes.forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, 0.3, 'triangle', 0.4), i * 200);
    });
  }

  public playHold(): void {
    this.playTone(440, 0.08, 'sine', 0.3);
    setTimeout(() => this.playTone(550, 0.08, 'sine', 0.3), 50);
  }

  public playPause(): void {
    this.playTone(330, 0.15, 'sine', 0.3);
  }

  public playResume(): void {
    this.playTone(440, 0.15, 'sine', 0.3);
  }

  // Volume control
  public setVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
  }

  public getVolume(): number {
    return this.masterVolume;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }
}

// Singleton instance
export const soundManager = new SoundManager();
