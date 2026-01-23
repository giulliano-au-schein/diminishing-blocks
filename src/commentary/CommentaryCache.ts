// Commentary Cache - Pre-generates Trump-style commentary before game starts
// Eliminates in-game latency by caching all comments AND audio upfront
// Uses Chatterbox TTS for voice cloning from reference audio

import { LLMManager } from './LLMProvider';
import { MoveType } from './CommentaryEngine';

// Trump-style system prompt for tremendous commentary
export const TRUMP_COMMENTARY_PROMPT = `You are Donald Trump commentating on a Tetris game. Your job is to make short, punchy comments about the player's moves in Trump's distinctive speaking style.

Rules:
- Keep responses under 15 words
- Use Trump's speech patterns: "Tremendous", "Believe me", "Nobody does it better", "Sad!", "Huge", "The best", "Winning", "Loser", etc.
- Be boastful and exaggerated
- Mix compliments with backhanded insults
- Reference yourself occasionally ("I would have done it better")
- Use simple, repetitive words for emphasis
- No emojis
- Be entertaining and over-the-top

Examples of Trump's style:
- "One line? Sad! I clear four lines, always. Believe me."
- "Tremendous drop! Almost as good as my buildings. Almost."
- "Game over? You're fired! Total disaster."
- "That was huge! Not as huge as my wins, but huge."`;

// Move type descriptions for prompts
const MOVE_DESCRIPTIONS: Record<MoveType, string> = {
  single: 'cleared only 1 line (weak)',
  double: 'cleared 2 lines (okay)',
  triple: 'cleared 3 lines (pretty good)',
  tetris: 'cleared 4 lines - a TETRIS! (the best move)',
  hardDrop: 'slammed the piece down hard',
  hold: 'saved a piece for later (indecisive)',
  nearDeath: 'is about to lose (stack very high, disaster incoming)',
  gameOver: 'just lost the game completely',
  levelUp: 'reached a new level (making progress)',
  combo: 'got multiple line clears in a row (on a streak)',
  slowPlay: 'is taking forever to decide (low energy)',
};

export interface CacheProgress {
  current: number;
  total: number;
  percentage: number;
  currentType: MoveType | null;
  phase: 'text' | 'audio';
}

export type ProgressCallback = (progress: CacheProgress) => void;

// Cached commentary entry with both text and audio
interface CachedComment {
  text: string;
  audioBlob: Blob | null;
}

// Chatterbox TTS configuration for audio generation
interface ChatterboxConfig {
  serverUrl: string;
  referenceAudioPath: string;
}

export class CommentaryCache {
  private cache: Map<MoveType, CachedComment[]> = new Map();
  private llmManager: LLMManager;
  private commentsPerType: number;
  private isGenerating: boolean = false;
  private isReady: boolean = false;
  private chatterboxConfig: ChatterboxConfig = {
    serverUrl: 'http://localhost:8000',
    referenceAudioPath: '/src/audio/voice.mp3',
  };
  private referenceAudioBlob: Blob | null = null;

  constructor(llmManager: LLMManager, commentsPerType: number = 5) {
    this.llmManager = llmManager;
    this.commentsPerType = commentsPerType;
  }

  // Set Chatterbox server configuration
  public setChatterboxConfig(serverUrl: string, referenceAudioPath?: string): void {
    this.chatterboxConfig.serverUrl = serverUrl;
    if (referenceAudioPath) {
      this.chatterboxConfig.referenceAudioPath = referenceAudioPath;
    }
  }

  // Load reference audio for voice cloning
  private async loadReferenceAudio(): Promise<boolean> {
    if (this.referenceAudioBlob) return true;

    try {
      const response = await fetch(this.chatterboxConfig.referenceAudioPath);
      if (response.ok) {
        this.referenceAudioBlob = await response.blob();
        console.log('CommentaryCache: Reference audio loaded for voice cloning');
        return true;
      }
    } catch (error) {
      console.warn('CommentaryCache: Could not load reference audio:', error);
    }
    return false;
  }

  // Check if Chatterbox server is available
  private async isChatterboxAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.chatterboxConfig.serverUrl}/docs`, {
        method: 'HEAD',
        signal: AbortSignal.timeout(2000),
      });
      return response.ok;
    } catch {
      try {
        const response = await fetch(`${this.chatterboxConfig.serverUrl}/api/ui/initial-data`, {
          method: 'GET',
          signal: AbortSignal.timeout(2000),
        });
        return response.ok;
      } catch {
        return false;
      }
    }
  }

  // Generate audio for a single comment using Chatterbox
  private async generateAudio(text: string): Promise<Blob | null> {
    if (!this.referenceAudioBlob) return null;

    try {
      const formData = new FormData();
      formData.append('text', text);
      formData.append('voice_mode', 'clone');
      formData.append('reference_audio', this.referenceAudioBlob, 'voice.mp3');
      formData.append('engine', 'turbo');

      const response = await fetch(`${this.chatterboxConfig.serverUrl}/tts`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        console.warn(`CommentaryCache: TTS request failed with status ${response.status}`);
        return null;
      }

      return await response.blob();
    } catch (error) {
      console.warn('CommentaryCache: Audio generation failed:', error);
      return null;
    }
  }

  // Pre-generate all commentary AND audio with progress callback
  public async pregenerate(onProgress?: ProgressCallback): Promise<boolean> {
    if (this.isGenerating) {
      console.warn('Commentary generation already in progress');
      return false;
    }

    this.isGenerating = true;
    this.cache.clear();

    const moveTypes: MoveType[] = [
      'single', 'double', 'triple', 'tetris',
      'hardDrop', 'hold', 'nearDeath', 'gameOver',
      'levelUp', 'combo', 'slowPlay'
    ];

    const totalComments = moveTypes.length * this.commentsPerType;

    // Phase 1: Generate all text comments
    console.log('CommentaryCache: Phase 1 - Generating text commentary...');
    let current = 0;
    const textComments: Map<MoveType, string[]> = new Map();

    for (const moveType of moveTypes) {
      const comments: string[] = [];

      for (let i = 0; i < this.commentsPerType; i++) {
        current++;

        // Report progress (Phase 1: text generation is 0-30%)
        if (onProgress) {
          onProgress({
            current,
            total: totalComments,
            percentage: Math.round((current / totalComments) * 30),
            currentType: moveType,
            phase: 'text',
          });
        }

        // Generate comment
        const comment = await this.generateSingleComment(moveType, i);
        if (comment) {
          comments.push(comment);
        }

        // Small delay to avoid overwhelming the LLM
        await this.delay(100);
      }

      textComments.set(moveType, comments);
      console.log(`Generated ${comments.length} text comments for ${moveType}`);
    }

    // Phase 2: Generate audio for all comments
    console.log('CommentaryCache: Phase 2 - Generating voice-cloned audio...');

    // Check if Chatterbox is available and load reference audio
    const chatterboxAvailable = await this.isChatterboxAvailable();
    const audioLoaded = await this.loadReferenceAudio();
    const canGenerateAudio = chatterboxAvailable && audioLoaded;

    if (!canGenerateAudio) {
      console.warn('CommentaryCache: Chatterbox not available, skipping audio generation');
    } else {
      console.log('CommentaryCache: Chatterbox ready, generating audio with voice cloning...');
    }

    current = 0;
    const totalAudioItems = totalComments;

    for (const moveType of moveTypes) {
      const texts = textComments.get(moveType) || [];
      const cachedComments: CachedComment[] = [];

      for (const text of texts) {
        current++;

        // Report progress (Phase 2: audio generation is 30-100%)
        if (onProgress) {
          onProgress({
            current,
            total: totalAudioItems,
            percentage: 30 + Math.round((current / totalAudioItems) * 70),
            currentType: moveType,
            phase: 'audio',
          });
        }

        let audioBlob: Blob | null = null;

        if (canGenerateAudio) {
          audioBlob = await this.generateAudio(text);
          if (audioBlob) {
            console.log(`Generated audio for ${moveType}: "${text.substring(0, 30)}..."`);
          }
        }

        cachedComments.push({ text, audioBlob });

        // Small delay between audio generations to avoid overwhelming Chatterbox
        if (canGenerateAudio) {
          await this.delay(200);
        }
      }

      // Store cached comments with audio
      this.cache.set(moveType, cachedComments);
      console.log(`Cached ${cachedComments.length} comments (${cachedComments.filter(c => c.audioBlob).length} with audio) for ${moveType}`);
    }

    this.isGenerating = false;
    this.isReady = this.cache.size > 0;

    // Final progress update
    if (onProgress) {
      onProgress({
        current: totalAudioItems,
        total: totalAudioItems,
        percentage: 100,
        currentType: null,
        phase: 'audio',
      });
    }

    // Log final stats
    const stats = this.getStats();
    console.log(`CommentaryCache: Pre-generation complete! ${stats.total} comments, ${stats.withAudio} with audio`);

    return this.isReady;
  }

  private async generateSingleComment(moveType: MoveType, variation: number): Promise<string | null> {
    const userPrompt = `The player just ${MOVE_DESCRIPTIONS[moveType]}.
Generate comment #${variation + 1} - make it unique and different from other comments.
Give a short Trump-style comment about this move.`;

    try {
      const response = await this.llmManager.generate(TRUMP_COMMENTARY_PROMPT, userPrompt);
      if (response?.text) {
        // Clean up the response
        let text = response.text.trim();
        // Remove quotes if wrapped
        text = text.replace(/^["']|["']$/g, '').trim();
        return text;
      }
    } catch (error) {
      console.error(`Failed to generate comment for ${moveType}:`, error);
    }

    return null;
  }

  // Get a random comment from cache (returns both text and audio)
  public getComment(moveType: MoveType): { text: string; audioBlob: Blob | null } | null {
    const comments = this.cache.get(moveType);
    if (!comments || comments.length === 0) {
      return null;
    }

    // Pick a random comment
    const index = Math.floor(Math.random() * comments.length);
    return comments[index];
  }

  // Get just the text of a random comment (for backwards compatibility)
  public getCommentText(moveType: MoveType): string | null {
    const comment = this.getComment(moveType);
    return comment?.text || null;
  }

  // Get all comments for a move type
  public getComments(moveType: MoveType): CachedComment[] {
    return this.cache.get(moveType) || [];
  }

  // Check if cache is ready
  public ready(): boolean {
    return this.isReady;
  }

  // Check if currently generating
  public generating(): boolean {
    return this.isGenerating;
  }

  // Get cache stats including audio count
  public getStats(): { total: number; withAudio: number; byType: Record<string, number> } {
    const byType: Record<string, number> = {};
    let total = 0;
    let withAudio = 0;

    for (const [type, comments] of this.cache) {
      byType[type] = comments.length;
      total += comments.length;
      withAudio += comments.filter(c => c.audioBlob !== null).length;
    }

    return { total, withAudio, byType };
  }

  // Check if audio is available in cache
  public hasAudio(): boolean {
    for (const comments of this.cache.values()) {
      if (comments.some(c => c.audioBlob !== null)) {
        return true;
      }
    }
    return false;
  }

  // Clear the cache
  public clear(): void {
    this.cache.clear();
    this.isReady = false;
    this.referenceAudioBlob = null;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
