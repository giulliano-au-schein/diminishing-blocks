// Commentary Cache - Pre-generates Trump-style commentary before game starts
// Eliminates in-game latency by caching all comments upfront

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
}

export type ProgressCallback = (progress: CacheProgress) => void;

export class CommentaryCache {
  private cache: Map<MoveType, string[]> = new Map();
  private llmManager: LLMManager;
  private commentsPerType: number;
  private isGenerating: boolean = false;
  private isReady: boolean = false;

  constructor(llmManager: LLMManager, commentsPerType: number = 5) {
    this.llmManager = llmManager;
    this.commentsPerType = commentsPerType;
  }

  // Pre-generate all commentary with progress callback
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

    const total = moveTypes.length * this.commentsPerType;
    let current = 0;

    for (const moveType of moveTypes) {
      const comments: string[] = [];

      for (let i = 0; i < this.commentsPerType; i++) {
        current++;

        // Report progress
        if (onProgress) {
          onProgress({
            current,
            total,
            percentage: Math.round((current / total) * 100),
            currentType: moveType,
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

      // Store comments for this move type
      this.cache.set(moveType, comments);
      console.log(`Cached ${comments.length} comments for ${moveType}`);
    }

    this.isGenerating = false;
    this.isReady = this.cache.size > 0;

    // Final progress update
    if (onProgress) {
      onProgress({
        current: total,
        total,
        percentage: 100,
        currentType: null,
      });
    }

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

  // Get a random comment from cache
  public getComment(moveType: MoveType): string | null {
    const comments = this.cache.get(moveType);
    if (!comments || comments.length === 0) {
      return null;
    }

    // Pick a random comment
    const index = Math.floor(Math.random() * comments.length);
    return comments[index];
  }

  // Get all comments for a move type
  public getComments(moveType: MoveType): string[] {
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

  // Get cache stats
  public getStats(): { total: number; byType: Record<string, number> } {
    const byType: Record<string, number> = {};
    let total = 0;

    for (const [type, comments] of this.cache) {
      byType[type] = comments.length;
      total += comments.length;
    }

    return { total, byType };
  }

  // Clear the cache
  public clear(): void {
    this.cache.clear();
    this.isReady = false;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
