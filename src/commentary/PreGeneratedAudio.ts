// Pre-Generated Audio Manager
// Loads and serves pre-generated voice-cloned audio files from disk
// Falls back to live generation when pre-generated pool is exhausted

import { MoveType } from './CommentaryEngine';

interface AudioEntry {
  file: string;
  text: string;
  audioUrl?: string;
  used: boolean;
}

interface AudioManifest {
  [key: string]: { file: string; text: string }[];
}

export class PreGeneratedAudio {
  private manifest: AudioManifest | null = null;
  private audioPool: Map<MoveType, AudioEntry[]> = new Map();
  private basePath: string = '/src/audio/commentary';
  private isLoaded: boolean = false;
  private loadPromise: Promise<boolean> | null = null;

  constructor(basePath?: string) {
    if (basePath) {
      this.basePath = basePath;
    }
  }

  /**
   * Load the manifest and pre-cache audio URLs
   */
  public async load(): Promise<boolean> {
    // Return existing promise if already loading
    if (this.loadPromise) {
      return this.loadPromise;
    }

    this.loadPromise = this._load();
    return this.loadPromise;
  }

  private async _load(): Promise<boolean> {
    try {
      // Load manifest
      const response = await fetch(`${this.basePath}/manifest.json`);
      if (!response.ok) {
        console.warn('PreGeneratedAudio: Manifest not found');
        return false;
      }

      this.manifest = await response.json();
      console.log('PreGeneratedAudio: Manifest loaded');

      // Initialize audio pool for each move type
      for (const [moveType, entries] of Object.entries(this.manifest!)) {
        const audioEntries: AudioEntry[] = entries.map(entry => ({
          file: entry.file,
          text: entry.text,
          audioUrl: `${this.basePath}/${entry.file}`,
          used: false,
        }));
        this.audioPool.set(moveType as MoveType, audioEntries);
      }

      // Log stats
      const total = Array.from(this.audioPool.values()).reduce((sum, arr) => sum + arr.length, 0);
      console.log(`PreGeneratedAudio: Loaded ${total} pre-generated audio files`);

      this.isLoaded = true;
      return true;
    } catch (error) {
      console.warn('PreGeneratedAudio: Failed to load manifest:', error);
      return false;
    }
  }

  /**
   * Get an unused pre-generated audio for a move type
   * Returns null if all pre-generated audios for this type have been used
   */
  public getAudio(moveType: MoveType): { text: string; audioUrl: string } | null {
    if (!this.isLoaded) {
      return null;
    }

    const pool = this.audioPool.get(moveType);
    if (!pool) {
      return null;
    }

    // Find an unused entry
    const unused = pool.filter(entry => !entry.used);
    if (unused.length === 0) {
      console.log(`PreGeneratedAudio: All ${moveType} audios used, will use live generation`);
      return null;
    }

    // Pick a random unused entry and mark it as used
    const index = Math.floor(Math.random() * unused.length);
    const entry = unused[index];
    entry.used = true;

    const remaining = pool.filter(e => !e.used).length;
    console.log(`PreGeneratedAudio: Using ${entry.file} (${remaining} remaining for ${moveType})`);

    return {
      text: entry.text,
      audioUrl: entry.audioUrl!,
    };
  }

  /**
   * Check if there are any unused pre-generated audios for a move type
   */
  public hasUnused(moveType: MoveType): boolean {
    const pool = this.audioPool.get(moveType);
    if (!pool) return false;
    return pool.some(entry => !entry.used);
  }

  /**
   * Check if any pre-generated audios are available at all
   */
  public hasAnyUnused(): boolean {
    for (const pool of this.audioPool.values()) {
      if (pool.some(entry => !entry.used)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Reset all audios to unused state (for new game)
   */
  public reset(): void {
    for (const pool of this.audioPool.values()) {
      pool.forEach(entry => {
        entry.used = false;
      });
    }
    console.log('PreGeneratedAudio: Reset all audios to unused');
  }

  /**
   * Reset audios for a specific move type only (when pool exhausted)
   */
  public resetType(moveType: MoveType): void {
    const pool = this.audioPool.get(moveType);
    if (pool) {
      pool.forEach(entry => {
        entry.used = false;
      });
      console.log(`PreGeneratedAudio: Reset ${moveType} audios to unused`);
    }
  }

  /**
   * Get stats about pre-generated audio usage
   */
  public getStats(): { total: number; used: number; remaining: number; byType: Record<string, { total: number; used: number }> } {
    let total = 0;
    let used = 0;
    const byType: Record<string, { total: number; used: number }> = {};

    for (const [moveType, pool] of this.audioPool) {
      const typeTotal = pool.length;
      const typeUsed = pool.filter(e => e.used).length;
      total += typeTotal;
      used += typeUsed;
      byType[moveType] = { total: typeTotal, used: typeUsed };
    }

    return { total, used, remaining: total - used, byType };
  }

  /**
   * Check if loaded
   */
  public ready(): boolean {
    return this.isLoaded;
  }
}

// Singleton instance
let preGeneratedAudioInstance: PreGeneratedAudio | null = null;

export function getPreGeneratedAudio(): PreGeneratedAudio {
  if (!preGeneratedAudioInstance) {
    preGeneratedAudioInstance = new PreGeneratedAudio();
  }
  return preGeneratedAudioInstance;
}
