// Commentary Engine - Generates snarky comments using LLM
// Supports local (Ollama/Qwen2.5) and cloud (Anthropic) providers
// Now with pre-generated Trump-style commentary cache

import { LLMManager, COMMENTARY_SYSTEM_PROMPT } from './LLMProvider';
import { CommentaryCache, ProgressCallback } from './CommentaryCache';
export type { ProgressCallback } from './CommentaryCache';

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

  constructor(config: Partial<CommentaryConfig> = {}) {
    this.llmManager = new LLMManager({
      provider: config.provider || 'auto',
      ollamaEndpoint: config.ollamaEndpoint || 'http://localhost:11434',
      ollamaModel: config.ollamaModel || 'qwen2.5:latest',
      anthropicApiKey: config.anthropicApiKey || '',
    });

    // Initialize commentary cache for pre-generation
    this.cache = new CommentaryCache(this.llmManager, 5);
  }

  // Pre-generate Trump-style commentary before game starts
  public async pregenerateCommentary(onProgress?: ProgressCallback): Promise<boolean> {
    console.log('Starting Trump-style commentary pre-generation...');
    const success = await this.cache.pregenerate(onProgress);
    if (success) {
      this.useCache = true;
      console.log('Commentary cache ready!', this.cache.getStats());
    }
    return success;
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

  // Main generation method
  public async generateComment(moveType: MoveType, context: GameContext): Promise<string> {
    // Try cache first if enabled and ready
    if (this.useCache && this.cache.ready()) {
      const cachedComment = this.cache.getComment(moveType);
      if (cachedComment) {
        console.log(`Commentary [${moveType}] via Cache (Trump): "${cachedComment}"`);
        return cachedComment;
      }
    }

    // Try live LLM generation
    try {
      const userPrompt = this.buildPrompt(moveType, context);
      const response = await this.llmManager.generate(COMMENTARY_SYSTEM_PROMPT, userPrompt);

      if (response?.text) {
        console.log(`Commentary [${moveType}] via ${response.provider}: "${response.text}"`);
        return response.text;
      }
    } catch (error) {
      console.warn('LLM commentary failed, using fallback:', error);
    }

    // Fallback to pre-generated responses
    return this.getFallbackComment(moveType);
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
