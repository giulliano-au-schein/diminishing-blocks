// Commentary Engine - LLM integration for generating snarky comments
// Uses Anthropic Claude API with fallback to pre-generated responses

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
  apiKey?: string;
  useAI: boolean;
  personality: 'snarky' | 'supportive' | 'unhinged';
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

const SYSTEM_PROMPT = `You are a snarky, witty AI commentator for a Tetris game. Your job is to make short, punchy comments about the player's moves.

Rules:
- Keep responses under 12 words
- Be sarcastic and diminishing, but not mean-spirited
- Reference the specific move type and context
- Occasionally acknowledge good plays with backhanded compliments
- Be funny and entertaining
- No emojis
- Vary your responses - don't repeat yourself

Personality: Think of a sports commentator who's seen too many games and is slightly unimpressed by everything.`;

export class CommentaryEngine {
  private config: CommentaryConfig;
  private lastComments: Map<MoveType, string[]> = new Map();

  constructor(config: Partial<CommentaryConfig> = {}) {
    this.config = {
      apiKey: config.apiKey || '',
      useAI: config.useAI ?? true,
      personality: config.personality || 'snarky',
    };
  }

  public setApiKey(apiKey: string): void {
    this.config.apiKey = apiKey;
  }

  public async generateComment(moveType: MoveType, context: GameContext): Promise<string> {
    // Try AI generation if enabled and API key is set
    if (this.config.useAI && this.config.apiKey) {
      try {
        const aiComment = await this.generateAIComment(moveType, context);
        if (aiComment) {
          return aiComment;
        }
      } catch (error) {
        console.warn('AI commentary failed, using fallback:', error);
      }
    }

    // Fallback to pre-generated responses
    return this.getFallbackComment(moveType);
  }

  private async generateAIComment(moveType: MoveType, context: GameContext): Promise<string | null> {
    const userPrompt = this.buildPrompt(moveType, context);
    const apiKey = this.config.apiKey;

    if (!apiKey) {
      return null;
    }

    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: 'claude-3-5-haiku-20241022',
          max_tokens: 50,
          system: SYSTEM_PROMPT,
          messages: [
            {
              role: 'user',
              content: userPrompt,
            },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      const text = data.content?.[0]?.text?.trim();

      if (text) {
        return text;
      }
    } catch (error) {
      console.error('Anthropic API error:', error);
    }

    return null;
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

    return comment;
  }

  public setUseAI(useAI: boolean): void {
    this.config.useAI = useAI;
  }

  public isAIEnabled(): boolean {
    return this.config.useAI && !!this.config.apiKey;
  }
}
