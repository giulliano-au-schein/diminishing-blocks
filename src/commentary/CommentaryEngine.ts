// Commentary Engine - Generates snarky comments using LLM
// Supports local (Ollama/Qwen2.5) and cloud (Anthropic) providers
// Now with pre-generated Trump-style commentary AND audio cache
// Uses disk-based pre-generated audio first, then live Chatterbox generation

import { LLMManager, COMMENTARY_SYSTEM_PROMPT } from './LLMProvider';
import { CommentaryCache, ProgressCallback } from './CommentaryCache';
import { getPreGeneratedAudio, PreGeneratedAudio } from './PreGeneratedAudio';
export type { ProgressCallback } from './CommentaryCache';

// Commentary result with optional pre-generated audio
export interface CommentaryResult {
  text: string;
  audioBlob: Blob | null;
  source: 'cache' | 'llm' | 'fallback';
}

export type MoveType =
  | 'single'      // 1 line clear
  | 'double'      // 2 line clear
  | 'triple'      // 3 line clear
  | 'tetris'      // 4 line clear
  | 'hardDrop'    // Hard drop
  | 'hold'        // Hold piece
  | 'nearDeath'   // Stack is dangerously high
  | 'gameOver'    // Game ended
  | 'levelUp'     // Level increased
  | 'combo'       // Combo chain
  | 'slowPlay';   // Taking too long

export interface GameContext {
  score: number;
  level: number;
  lines: number;
  combo: number;
  stackHeight: number; // How high the stack is (0-20)
}

export interface CommentaryConfig {
  provider: 'ollama' | 'anthropic' | 'auto';
  ollamaEndpoint: string;
  ollamaModel: string;
  anthropicApiKey: string;
}

// Pre-generated fallback responses for each move type
const FALLBACK_COMMENTS: Record<MoveType, string[]> = {
  single: [
    "One line? That's it?",
    "Wow, a single. Revolutionary.",
    "My grandmother clears more lines.",
    "One line at a time, like a true amateur.",
    "Participation trophy material right here.",
    "A single line. How... adequate.",
    "That's cute. Real cute.",
  ],
  double: [
    "Two lines. You're really trying, huh?",
    "A double! Don't strain yourself.",
    "Okay, that was almost respectable.",
    "Two whole lines. Slow clap.",
    "Getting warmer. Still cold though.",
  ],
  triple: [
    "Three lines? Now you're showing off.",
    "A triple! Did you mean to do that?",
    "Okay okay, not completely hopeless.",
    "Three lines. I'm mildly impressed.",
    "Was that skill or luck? I'm betting luck.",
  ],
  tetris: [
    "A Tetris! Finally, some competence!",
    "BOOM! That's what I'm talking about!",
    "Four lines! Did you hurt yourself?",
    "Now THAT'S how you play! Do it again.",
    "A real Tetris! I didn't think you had it in you.",
    "Okay, that was actually impressive. Don't let it go to your head.",
  ],
  hardDrop: [
    "SLAM! Aggressive. I like it.",
    "Someone's impatient.",
    "Hard drop? More like hard cope.",
    "Dropping it like your grades.",
    "Fast fingers, slow brain.",
  ],
  hold: [
    "Can't decide? Typical.",
    "Holding? Make up your mind!",
    "Ah yes, the 'I don't know what I'm doing' button.",
    "Save it for later, like your potential.",
    "Hold piece? More like hold my disappointment.",
  ],
  nearDeath: [
    "Getting a little high up there, aren't we?",
    "I can smell the panic from here.",
    "This is fine. Everything is fine.",
    "The end is near. I can feel it.",
    "Top of the board? Rookie move.",
    "Sweating yet?",
  ],
  gameOver: [
    "And that's game. Better luck next life.",
    "GAME OVER! Thanks for the entertainment.",
    "Well, that was embarrassing.",
    "You died as you lived: poorly.",
    "RIP your high score dreams.",
    "Game over! The blocks win again.",
    "That's it? That's all you got?",
  ],
  levelUp: [
    "Level up! Things are about to get spicy.",
    "Oh, you thought this was hard? Cute.",
    "Faster blocks incoming. Good luck.",
    "New level, same struggling you.",
    "Congratulations on surviving... so far.",
  ],
  combo: [
    "Combo! Someone's feeling confident.",
    "Keep the chain going! Or don't. Whatever.",
    "Look at you, stringing lines together!",
    "A combo! Don't choke now.",
  ],
  slowPlay: [
    "Any day now...",
    "Did you fall asleep?",
    "The blocks are getting bored.",
    "Thinking is overrated. Just drop it.",
    "Time is a construct, but still... hurry up.",
  ],
};

export class CommentaryEngine {
  private llmManager: LLMManager;
  private lastComments: Map<MoveType, string[]> = new Map();
  private cache: CommentaryCache;
  private useCache: boolean = false;
  private chatterboxServerUrl: string = 'http://localhost:8000';
  private voiceReferenceAudio: string = '/src/audio/voice.mp3';
  private preGeneratedAudio: PreGeneratedAudio;
  private preGeneratedLoaded: boolean = false;

  constructor(config: Partial<CommentaryConfig> = {}) {
    this.llmManager = new LLMManager({
      provider: config.provider || 'auto',
      ollamaEndpoint: config.ollamaEndpoint || 'http://localhost:11434',
      ollamaModel: config.ollamaModel || 'qwen2.5:latest',
      anthropicApiKey: config.anthropicApiKey || '',
    });

    // Initialize commentary cache for live pre-generation
    this.cache = new CommentaryCache(this.llmManager, 5);

    // Initialize pre-generated audio loader (disk-based)
    this.preGeneratedAudio = getPreGeneratedAudio();
    this.loadPreGeneratedAudio();
  }

  // Load pre-generated audio files from disk
  private async loadPreGeneratedAudio(): Promise<void> {
    try {
      const loaded = await this.preGeneratedAudio.load();
      this.preGeneratedLoaded = loaded;
      if (loaded) {
        console.log('CommentaryEngine: Pre-generated audio files loaded from disk');
      }
    } catch (error) {
      console.warn('CommentaryEngine: Failed to load pre-generated audio:', error);
    }
  }

  // Configure Chatterbox for audio pre-generation
  public setChatterboxConfig(serverUrl: string, referenceAudioPath?: string): void {
    this.chatterboxServerUrl = serverUrl;
    if (referenceAudioPath) {
      this.voiceReferenceAudio = referenceAudioPath;
    }
    this.cache.setChatterboxConfig(serverUrl, referenceAudioPath);
  }

  // Pre-generate Trump-style commentary AND audio before game starts
  public async pregenerateCommentary(onProgress?: ProgressCallback): Promise<boolean> {
    console.log('Starting Trump-style commentary + audio pre-generation...');

    // Ensure Chatterbox config is set before pre-generating
    this.cache.setChatterboxConfig(this.chatterboxServerUrl, this.voiceReferenceAudio);

    const success = await this.cache.pregenerate(onProgress);
    if (success) {
      this.useCache = true;
      const stats = this.cache.getStats();
      console.log(`Commentary cache ready! ${stats.total} comments, ${stats.withAudio} with audio`);
    }
    return success;
  }

  // Check if cached audio is available (includes disk pre-generated)
  public hasCachedAudio(): boolean {
    return (this.preGeneratedLoaded && this.preGeneratedAudio.hasAnyUnused()) || this.cache.hasAudio();
  }

  // Get pre-generated audio stats
  public getPreGeneratedStats(): { total: number; used: number; remaining: number } | null {
    if (!this.preGeneratedLoaded) return null;
    const stats = this.preGeneratedAudio.getStats();
    return { total: stats.total, used: stats.used, remaining: stats.remaining };
  }

  // Reset pre-generated audio for new game (marks all as unused again)
  public resetPreGeneratedAudio(): void {
    if (this.preGeneratedLoaded) {
      this.preGeneratedAudio.reset();
    }
  }

  // Check if cache is ready
  public isCacheReady(): boolean {
    return this.cache.ready();
  }

  // Check if currently generating
  public isGenerating(): boolean {
    return this.cache.generating();
  }

  // Enable/disable cache usage
  public setUseCache(useCache: boolean): void {
    this.useCache = useCache;
  }

  // Configuration methods
  public setProvider(provider: 'ollama' | 'anthropic' | 'auto'): void {
    this.llmManager.setPreferredProvider(provider);
  }

  public setOllamaConfig(endpoint: string, model: string): void {
    this.llmManager.setOllamaConfig(endpoint, model);
  }

  public setAnthropicApiKey(apiKey: string): void {
    this.llmManager.setAnthropicApiKey(apiKey);
  }

  public async getStatus() {
    return this.llmManager.getStatus();
  }

  // Main generation method (returns text only for backwards compatibility)
  public async generateComment(moveType: MoveType, context: GameContext): Promise<string> {
    const result = await this.generateCommentWithAudio(moveType, context);
    return result.text;
  }

  // Generate commentary - ONLY uses pre-generated voice-cloned audio
  // No live generation fallback - all audio must be pre-generated
  public async generateCommentWithAudio(moveType: MoveType, context: GameContext): Promise<CommentaryResult> {
    // Only use disk-based pre-generated audio (voice-cloned)
    if (this.preGeneratedLoaded) {
      const preGenAudio = this.preGeneratedAudio.getAudio(moveType);
      if (preGenAudio) {
        console.log(`Commentary [${moveType}] via PreGen (Trump) +audio: "${preGenAudio.text}"`);
        // Fetch the audio file and convert to blob
        try {
          const response = await fetch(preGenAudio.audioUrl);
          if (response.ok) {
            const audioBlob = await response.blob();
            return {
              text: preGenAudio.text,
              audioBlob,
              source: 'cache',
            };
          }
        } catch (error) {
          console.warn('Failed to load pre-generated audio file:', error);
        }
      } else {
        // All audio for this type has been used - reset and get a fresh one
        console.log(`Commentary [${moveType}]: All audio used, resetting pool`);
        this.preGeneratedAudio.resetType(moveType);
        const freshAudio = this.preGeneratedAudio.getAudio(moveType);
        if (freshAudio) {
          try {
            const response = await fetch(freshAudio.audioUrl);
            if (response.ok) {
              const audioBlob = await response.blob();
              return {
                text: freshAudio.text,
                audioBlob,
                source: 'cache',
              };
            }
          } catch (error) {
            console.warn('Failed to load pre-generated audio file:', error);
          }
        }
      }
    }

    // If pre-generated audio not available, return silent (no commentary)
    console.warn(`Commentary [${moveType}]: No pre-generated audio available`);
    return {
      text: '',
      audioBlob: null,
      source: 'fallback',
    };
  }

  private buildPrompt(moveType: MoveType, context: GameContext): string {
    const moveDescriptions: Record<MoveType, string> = {
      single: 'cleared 1 line',
      double: 'cleared 2 lines',
      triple: 'cleared 3 lines',
      tetris: 'cleared 4 lines (TETRIS!)',
      hardDrop: 'hard dropped a piece',
      hold: 'used the hold feature',
      nearDeath: 'is about to lose (stack very high)',
      gameOver: 'just lost the game',
      levelUp: 'leveled up',
      combo: `got a ${context.combo}-hit combo`,
      slowPlay: 'is taking forever to make a move',
    };

    return `The player just ${moveDescriptions[moveType]}.
Current stats: Score ${context.score}, Level ${context.level}, ${context.lines} total lines.
${context.stackHeight > 15 ? 'The stack is dangerously high!' : ''}
Give a short snarky comment about this move.`;
  }

  private getFallbackComment(moveType: MoveType): string {
    const comments = FALLBACK_COMMENTS[moveType] || FALLBACK_COMMENTS.single;

    // Track recently used comments to avoid repetition
    const recentlyUsed = this.lastComments.get(moveType) || [];

    // Filter out recently used comments
    const available = comments.filter(c => !recentlyUsed.includes(c));

    // If all comments have been used, reset
    const pool = available.length > 0 ? available : comments;

    // Pick a random comment
    const comment = pool[Math.floor(Math.random() * pool.length)];

    // Track this comment as recently used
    recentlyUsed.push(comment);
    if (recentlyUsed.length > Math.floor(comments.length / 2)) {
      recentlyUsed.shift(); // Remove oldest
    }
    this.lastComments.set(moveType, recentlyUsed);

    console.log(`Commentary [${moveType}] via Fallback: "${comment}"`);
    return comment;
  }
}
