// LLM Provider abstraction for commentary generation
// Supports multiple backends: Ollama (local), Anthropic (cloud)

export interface LLMConfig {
  provider: 'ollama' | 'anthropic' | 'auto';
  ollamaEndpoint: string;
  ollamaModel: string;
  anthropicApiKey: string;
}

export interface LLMResponse {
  text: string;
  provider: string;
}

export interface LLMProvider {
  name: string;
  isAvailable(): Promise<boolean>;
  generate(systemPrompt: string, userPrompt: string): Promise<string | null>;
}

// System prompt for snarky Tetris commentary
export const COMMENTARY_SYSTEM_PROMPT = `You are a snarky, witty AI commentator for a Tetris game. Your job is to make short, punchy comments about the player's moves.

Rules:
- Keep responses under 12 words
- Be sarcastic and diminishing, but not mean-spirited
- Reference the specific move type and context
- Occasionally acknowledge good plays with backhanded compliments
- Be funny and entertaining
- No emojis
- Vary your responses - don't repeat yourself

Personality: Think of a sports commentator who's seen too many games and is slightly unimpressed by everything.`;

// ============================================
// Ollama Provider (Local Qwen2.5)
// ============================================
export class OllamaProvider implements LLMProvider {
  public name = 'Ollama (Local)';
  private endpoint: string;
  private model: string;

  constructor(endpoint: string = 'http://localhost:11434', model: string = 'qwen2.5:latest') {
    this.endpoint = endpoint;
    this.model = model;
  }

  public async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.endpoint}/api/tags`, {
        method: 'GET',
        signal: AbortSignal.timeout(2000), // 2 second timeout
      });

      if (!response.ok) return false;

      const data = await response.json();
      // Check if qwen2.5 model is available
      const models = data.models || [];
      const hasQwen = models.some((m: { name: string }) =>
        m.name.toLowerCase().includes('qwen')
      );

      if (!hasQwen) {
        console.log('Ollama available but Qwen2.5 not found. Available models:',
          models.map((m: { name: string }) => m.name).join(', '));
      }

      return true; // Ollama is running, even if qwen isn't pulled yet
    } catch (error) {
      console.log('Ollama not available:', error);
      return false;
    }
  }

  public async generate(systemPrompt: string, userPrompt: string): Promise<string | null> {
    try {
      const response = await fetch(`${this.endpoint}/api/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          prompt: `${systemPrompt}\n\nUser: ${userPrompt}\n\nAssistant:`,
          stream: false,
          options: {
            temperature: 0.8,
            top_p: 0.9,
            num_predict: 50, // Short responses
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama error: ${response.status}`);
      }

      const data = await response.json();
      const text = data.response?.trim();

      if (text) {
        // Clean up the response - remove quotes if present
        return text.replace(/^["']|["']$/g, '').trim();
      }

      return null;
    } catch (error) {
      console.error('Ollama generation error:', error);
      return null;
    }
  }

  public setModel(model: string): void {
    this.model = model;
  }

  public setEndpoint(endpoint: string): void {
    this.endpoint = endpoint;
  }
}

// ============================================
// Anthropic Provider (Cloud Claude)
// ============================================
export class AnthropicProvider implements LLMProvider {
  public name = 'Anthropic (Cloud)';
  private apiKey: string;

  constructor(apiKey: string = '') {
    this.apiKey = apiKey;
  }

  public async isAvailable(): Promise<boolean> {
    return !!this.apiKey;
  }

  public async generate(systemPrompt: string, userPrompt: string): Promise<string | null> {
    if (!this.apiKey) return null;

    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: 'claude-3-5-haiku-20241022',
          max_tokens: 50,
          system: systemPrompt,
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
      return data.content?.[0]?.text?.trim() || null;
    } catch (error) {
      console.error('Anthropic API error:', error);
      return null;
    }
  }

  public setApiKey(apiKey: string): void {
    this.apiKey = apiKey;
  }
}

// ============================================
// LLM Manager - Handles provider selection
// ============================================
export class LLMManager {
  private ollamaProvider: OllamaProvider;
  private anthropicProvider: AnthropicProvider;
  private preferredProvider: 'ollama' | 'anthropic' | 'auto';
  private cachedAvailability: Map<string, boolean> = new Map();
  private lastAvailabilityCheck: number = 0;

  constructor(config: Partial<LLMConfig> = {}) {
    this.ollamaProvider = new OllamaProvider(
      config.ollamaEndpoint || 'http://localhost:11434',
      config.ollamaModel || 'qwen2.5:latest'
    );
    this.anthropicProvider = new AnthropicProvider(config.anthropicApiKey || '');
    this.preferredProvider = config.provider || 'auto';
  }

  public async generate(systemPrompt: string, userPrompt: string): Promise<LLMResponse | null> {
    const provider = await this.selectProvider();

    if (!provider) {
      return null;
    }

    const text = await provider.generate(systemPrompt, userPrompt);

    if (text) {
      return {
        text,
        provider: provider.name,
      };
    }

    return null;
  }

  private async selectProvider(): Promise<LLMProvider | null> {
    // Check availability (with caching to avoid repeated checks)
    await this.refreshAvailability();

    const ollamaAvailable = this.cachedAvailability.get('ollama') || false;
    const anthropicAvailable = this.cachedAvailability.get('anthropic') || false;

    switch (this.preferredProvider) {
      case 'ollama':
        return ollamaAvailable ? this.ollamaProvider : null;

      case 'anthropic':
        return anthropicAvailable ? this.anthropicProvider : null;

      case 'auto':
      default:
        // Prefer local (Ollama) over cloud (Anthropic)
        if (ollamaAvailable) return this.ollamaProvider;
        if (anthropicAvailable) return this.anthropicProvider;
        return null;
    }
  }

  private async refreshAvailability(): Promise<void> {
    const now = Date.now();
    // Cache availability for 30 seconds
    if (now - this.lastAvailabilityCheck < 30000) {
      return;
    }

    this.lastAvailabilityCheck = now;

    // Check both providers in parallel
    const [ollamaAvailable, anthropicAvailable] = await Promise.all([
      this.ollamaProvider.isAvailable(),
      this.anthropicProvider.isAvailable(),
    ]);

    this.cachedAvailability.set('ollama', ollamaAvailable);
    this.cachedAvailability.set('anthropic', anthropicAvailable);

    console.log(`LLM availability - Ollama: ${ollamaAvailable}, Anthropic: ${anthropicAvailable}`);
  }

  // Configuration methods
  public setPreferredProvider(provider: 'ollama' | 'anthropic' | 'auto'): void {
    this.preferredProvider = provider;
  }

  public setOllamaConfig(endpoint: string, model: string): void {
    this.ollamaProvider.setEndpoint(endpoint);
    this.ollamaProvider.setModel(model);
    this.cachedAvailability.delete('ollama');
    this.lastAvailabilityCheck = 0;
  }

  public setAnthropicApiKey(apiKey: string): void {
    this.anthropicProvider.setApiKey(apiKey);
    this.cachedAvailability.delete('anthropic');
    this.lastAvailabilityCheck = 0;
  }

  public async getStatus(): Promise<{
    ollama: boolean;
    anthropic: boolean;
    preferred: string;
    active: string | null;
  }> {
    await this.refreshAvailability();

    const ollamaAvailable = this.cachedAvailability.get('ollama') || false;
    const anthropicAvailable = this.cachedAvailability.get('anthropic') || false;

    let active: string | null = null;
    if (this.preferredProvider === 'ollama' && ollamaAvailable) {
      active = 'ollama';
    } else if (this.preferredProvider === 'anthropic' && anthropicAvailable) {
      active = 'anthropic';
    } else if (this.preferredProvider === 'auto') {
      if (ollamaAvailable) active = 'ollama';
      else if (anthropicAvailable) active = 'anthropic';
    }

    return {
      ollama: ollamaAvailable,
      anthropic: anthropicAvailable,
      preferred: this.preferredProvider,
      active,
    };
  }
}
