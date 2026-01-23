// Main entry point for Tetris game
// Initializes game engine, renderer, input handling, and AI commentary

import { GameEngine } from './core/GameEngine';
import { Renderer } from './render/Renderer';
import { KeyboardHandler } from './input/KeyboardHandler';
import { soundManager } from './audio/SoundManager';
import { getCommentaryManager, CommentaryManager } from './commentary/CommentaryManager';

class TetrisGame {
  private canvas: HTMLCanvasElement;
  private engine: GameEngine;
  private renderer: Renderer;
  private inputHandler: KeyboardHandler;
  private commentary: CommentaryManager;
  private animationFrameId: number = 0;
  private isRunning: boolean = false;

  constructor() {
    // Get or create canvas
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.id = 'game-canvas';
      document.body.appendChild(this.canvas);
    }

    // Initialize game components
    this.engine = new GameEngine();
    this.renderer = new Renderer(this.canvas);
    this.inputHandler = new KeyboardHandler(this.engine);

    // Initialize AI commentary system with auto-detection
    this.commentary = getCommentaryManager({
      enabled: true,
      minInterval: 3500,
      provider: 'auto', // Auto-detect: prefer Ollama, fallback to Anthropic
    });

    // Load saved configuration
    this.loadSavedConfig();

    // Set up event listeners
    this.setupEventListeners();

    // Initial resize
    this.handleResize();

    // Set up LLM configuration UI
    this.setupLLMConfigUI();

    // Check provider status on load
    this.updateProviderStatus();

    // Load background music
    this.loadBackgroundMusic();
  }

  private async loadBackgroundMusic(): Promise<void> {
    // Load the main gameplay soundtrack
    const loaded = await soundManager.loadBackgroundMusic('/src/audio/soundtrack/Midnight Victory Lap.mp3');
    if (loaded) {
      console.log('Background music ready: Midnight Victory Lap');
    }
  }

  private loadSavedConfig(): void {
    // Load Anthropic API key
    const savedApiKey = localStorage.getItem('anthropic_api_key');
    if (savedApiKey) {
      this.commentary.setAnthropicApiKey(savedApiKey);
    }

    // Load Ollama config
    const ollamaEndpoint = localStorage.getItem('ollama_endpoint') || 'http://localhost:11434';
    const ollamaModel = localStorage.getItem('ollama_model') || 'qwen2.5:latest';
    this.commentary.setOllamaConfig(ollamaEndpoint, ollamaModel);

    // Load preferred LLM provider
    const provider = localStorage.getItem('llm_provider') as 'ollama' | 'anthropic' | 'auto' | null;
    if (provider) {
      this.commentary.setProvider(provider);
    }

    // Load Chatterbox TTS config
    const chatterboxUrl = localStorage.getItem('chatterbox_url') || 'http://localhost:8000';
    this.commentary.setChatterboxConfig(chatterboxUrl);

    // Load TTS provider preference
    const ttsProvider = localStorage.getItem('tts_provider') as 'chatterbox' | 'webspeech' | 'auto' | null;
    if (ttsProvider) {
      this.commentary.setTTSProvider(ttsProvider);
    }
  }

  private async updateProviderStatus(): Promise<void> {
    const statusEl = document.getElementById('provider-status');
    const ollamaStatusEl = document.getElementById('ollama-status');
    const anthropicStatusEl = document.getElementById('anthropic-status');
    const chatterboxStatusEl = document.getElementById('chatterbox-status');

    if (!statusEl) return;

    statusEl.textContent = 'Checking providers...';
    statusEl.className = 'provider-status checking';

    try {
      const llmStatus = await this.commentary.getProviderStatus();
      const ttsStatus = await this.commentary.getTTSProviderStatus();

      // Update LLM provider status indicators
      if (ollamaStatusEl) {
        ollamaStatusEl.textContent = llmStatus.ollama ? 'Connected' : 'Not available';
        ollamaStatusEl.className = `status-indicator ${llmStatus.ollama ? 'connected' : 'disconnected'}`;
      }

      if (anthropicStatusEl) {
        anthropicStatusEl.textContent = llmStatus.anthropic ? 'API key set' : 'No API key';
        anthropicStatusEl.className = `status-indicator ${llmStatus.anthropic ? 'connected' : 'disconnected'}`;
      }

      // Update TTS provider status
      if (chatterboxStatusEl) {
        chatterboxStatusEl.textContent = ttsStatus.chatterbox ? 'Voice cloning ready' : 'Not available';
        chatterboxStatusEl.className = `status-indicator ${ttsStatus.chatterbox ? 'connected' : 'disconnected'}`;
      }

      // Build status message showing both LLM and TTS
      let llmText = '';
      if (llmStatus.active === 'ollama') {
        llmText = 'LLM: Qwen2.5 (Local)';
      } else if (llmStatus.active === 'anthropic') {
        llmText = 'LLM: Claude (Cloud)';
      } else {
        llmText = 'LLM: Fallback responses';
      }

      let ttsText = '';
      if (ttsStatus.active === 'chatterbox') {
        ttsText = 'Voice: Cloned (Chatterbox)';
      } else if (ttsStatus.active === 'webspeech') {
        ttsText = 'Voice: Browser TTS';
      } else {
        ttsText = 'Voice: None';
      }

      statusEl.textContent = `${llmText} | ${ttsText}`;
      statusEl.className = `provider-status ${llmStatus.active ? 'active-local' : 'fallback'}`;
    } catch (error) {
      statusEl.textContent = 'Error checking providers';
      statusEl.className = 'provider-status error';
    }
  }

  private setupLLMConfigUI(): void {
    // Provider selection
    const providerSelect = document.getElementById('provider-select') as HTMLSelectElement;
    if (providerSelect) {
      const savedProvider = localStorage.getItem('llm_provider') || 'auto';
      providerSelect.value = savedProvider;

      providerSelect.addEventListener('change', () => {
        const provider = providerSelect.value as 'ollama' | 'anthropic' | 'auto';
        localStorage.setItem('llm_provider', provider);
        this.commentary.setProvider(provider);
        this.updateProviderStatus();
      });
    }

    // Ollama endpoint configuration
    const ollamaEndpointInput = document.getElementById('ollama-endpoint') as HTMLInputElement;
    const ollamaModelInput = document.getElementById('ollama-model') as HTMLInputElement;
    const saveOllamaBtn = document.getElementById('save-ollama');

    if (ollamaEndpointInput && ollamaModelInput && saveOllamaBtn) {
      ollamaEndpointInput.value = localStorage.getItem('ollama_endpoint') || 'http://localhost:11434';
      ollamaModelInput.value = localStorage.getItem('ollama_model') || 'qwen2.5:latest';

      saveOllamaBtn.addEventListener('click', () => {
        const endpoint = ollamaEndpointInput.value.trim();
        const model = ollamaModelInput.value.trim();

        localStorage.setItem('ollama_endpoint', endpoint);
        localStorage.setItem('ollama_model', model);
        this.commentary.setOllamaConfig(endpoint, model);
        this.updateProviderStatus();
      });
    }

    // Anthropic API key configuration
    const apiKeyInput = document.getElementById('api-key-input') as HTMLInputElement;
    const saveApiKeyBtn = document.getElementById('save-api-key');

    if (apiKeyInput && saveApiKeyBtn) {
      const savedKey = localStorage.getItem('anthropic_api_key');
      if (savedKey) {
        apiKeyInput.value = savedKey;
      }

      saveApiKeyBtn.addEventListener('click', () => {
        const apiKey = apiKeyInput.value.trim();
        if (apiKey) {
          localStorage.setItem('anthropic_api_key', apiKey);
          this.commentary.setAnthropicApiKey(apiKey);
        } else {
          localStorage.removeItem('anthropic_api_key');
          this.commentary.setAnthropicApiKey('');
        }
        this.updateProviderStatus();
      });
    }

    // Commentary toggle
    const commentaryToggle = document.getElementById('commentary-toggle') as HTMLInputElement;
    if (commentaryToggle) {
      commentaryToggle.checked = true;
      commentaryToggle.addEventListener('change', () => {
        this.commentary.setEnabled(commentaryToggle.checked);
      });
    }

    // Refresh status button
    const refreshBtn = document.getElementById('refresh-status');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        this.updateProviderStatus();
      });
    }

    // Chatterbox TTS configuration
    const chatterboxUrlInput = document.getElementById('chatterbox-url') as HTMLInputElement;
    const saveChatterboxBtn = document.getElementById('save-chatterbox');
    const ttsProviderSelect = document.getElementById('tts-provider-select') as HTMLSelectElement;

    if (chatterboxUrlInput && saveChatterboxBtn) {
      chatterboxUrlInput.value = localStorage.getItem('chatterbox_url') || 'http://localhost:8000';

      saveChatterboxBtn.addEventListener('click', () => {
        const url = chatterboxUrlInput.value.trim();
        localStorage.setItem('chatterbox_url', url);
        this.commentary.setChatterboxConfig(url);
        this.updateProviderStatus();
      });
    }

    if (ttsProviderSelect) {
      const savedTTSProvider = localStorage.getItem('tts_provider') || 'auto';
      ttsProviderSelect.value = savedTTSProvider;

      ttsProviderSelect.addEventListener('change', () => {
        const provider = ttsProviderSelect.value as 'chatterbox' | 'webspeech' | 'auto';
        localStorage.setItem('tts_provider', provider);
        this.commentary.setTTSProvider(provider);
        this.updateProviderStatus();
      });
    }
  }

  private setupEventListeners(): void {
    // Handle window resize
    window.addEventListener('resize', () => this.handleResize());

    // Handle game events
    this.engine.onEvent((event) => {
      // Update commentary context
      const state = this.engine.getState();
      this.commentary.updateContext({
        score: state.score,
        level: state.level,
        lines: state.lines,
        combo: state.combo,
      });

      switch (event.type) {
        case 'lineClear':
          const completedLines = this.engine.getBoard().getCompletedLines();
          this.renderer.triggerLineClear(completedLines);
          soundManager.playLineClear(event.lines);
          if (event.lines === 4) {
            this.renderer.triggerScreenShake(8, 300);
          } else if (event.lines >= 2) {
            this.renderer.triggerScreenShake(4, 150);
          }
          this.commentary.handleGameEvent(event);
          break;

        case 'hardDrop':
          this.renderer.triggerScreenShake(3, 100);
          soundManager.playHardDrop();
          this.commentary.handleGameEvent(event);
          break;

        case 'pieceLock':
          soundManager.playLock();
          break;

        case 'hold':
          soundManager.playHold();
          this.commentary.handleGameEvent(event);
          break;

        case 'gameOver':
          console.log(`Game Over! Final Score: ${event.finalScore}`);
          soundManager.playGameOver();
          this.commentary.handleGameEvent(event);
          break;

        case 'levelUp':
          console.log(`Level Up! Now at level ${event.level}`);
          soundManager.playLevelUp();
          this.commentary.handleGameEvent(event);
          break;
      }
    });

    // Handle restart on game over
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Enter' && this.engine.getState().gameState === 'gameover') {
        this.start();
      }
    });

    // Start button - now triggers pre-generation first
    const startButton = document.getElementById('start-button');
    if (startButton) {
      startButton.addEventListener('click', () => this.handleStartClick());
    }
  }

  private async handleStartClick(): Promise<void> {
    const startScreen = document.getElementById('start-screen');
    const loadingScreen = document.getElementById('loading-screen');
    const loadingBar = document.getElementById('loading-bar');
    const loadingProgress = document.getElementById('loading-progress');
    const loadingStatus = document.getElementById('loading-status');
    const loadingType = document.getElementById('loading-type');

    // Check if we have pre-generated audio from disk
    // If yes, start immediately - no need for live pre-generation
    const preGenStats = this.commentary.getPreGeneratedStats();
    if (preGenStats && preGenStats.total > 0) {
      console.log(`Starting with ${preGenStats.total} pre-generated audio files from disk`);
      this.commentary.resetForNewGame(); // Reset usage tracking for new game
      this.start();
      return;
    }

    // Check if LLM is available for live pre-generation (fallback if no disk audio)
    const llmStatus = await this.commentary.getProviderStatus();
    const hasLLM = llmStatus.active !== null;

    if (!hasLLM) {
      // No LLM and no pre-generated audio, start game with text fallback
      console.log('No LLM available and no pre-generated audio, using text fallback');
      this.start();
      return;
    }

    // Show loading screen
    if (startScreen) startScreen.style.display = 'none';
    if (loadingScreen) loadingScreen.classList.remove('hidden');

    // Trump-style loading messages for text phase
    const textLoadingMessages = [
      "Preparing the best words, believe me!",
      "Making commentary great again!",
      "Nobody generates comments like us!",
      "Tremendous words incoming!",
    ];

    // Trump-style loading messages for audio phase
    const audioLoadingMessages = [
      "Cloning my beautiful voice!",
      "Recording the best sounds, folks!",
      "Making audio great again!",
      "Nobody has better voice cloning!",
      "Tremendous audio generation!",
      "The voice everyone's talking about!",
    ];

    let messageIndex = 0;
    let currentPhase: 'text' | 'audio' = 'text';
    const messageInterval = setInterval(() => {
      if (loadingStatus) {
        const messages = currentPhase === 'text' ? textLoadingMessages : audioLoadingMessages;
        loadingStatus.textContent = messages[messageIndex % messages.length];
        messageIndex++;
      }
    }, 2000);

    // Pre-generate commentary AND audio with progress updates
    const success = await this.commentary.pregenerateCommentary((progress) => {
      // Update phase for loading messages
      if (progress.phase !== currentPhase) {
        currentPhase = progress.phase;
        messageIndex = 0;
      }

      if (loadingBar) {
        loadingBar.style.width = `${progress.percentage}%`;
      }
      if (loadingProgress) {
        loadingProgress.textContent = `${progress.percentage}%`;
      }
      if (loadingType && progress.currentType) {
        const phaseLabel = progress.phase === 'text' ? 'Writing' : 'Recording';
        loadingType.textContent = `${phaseLabel}: ${progress.currentType}`;
      } else if (loadingType && progress.percentage === 100) {
        loadingType.textContent = 'All commentary ready!';
      }
    });

    clearInterval(messageInterval);

    if (success) {
      const hasAudio = this.commentary.hasCachedAudio();
      if (loadingStatus) {
        loadingStatus.textContent = hasAudio
          ? "Commentary & voice ready! Starting game..."
          : "Commentary ready! Starting game...";
      }
      if (loadingType) {
        loadingType.textContent = hasAudio
          ? "Voice cloning complete! Let's make Tetris great again!"
          : "Let's make Tetris great again!";
      }
    } else {
      if (loadingStatus) loadingStatus.textContent = "Using fallback comments. Sad!";
    }

    // Brief pause to show completion
    await new Promise(resolve => setTimeout(resolve, 500));

    // Hide loading screen and start game
    if (loadingScreen) loadingScreen.classList.add('hidden');
    this.start();
  }

  private handleResize(): void {
    const container = this.canvas.parentElement || document.body;
    const width = Math.min(container.clientWidth, 800);
    const height = Math.min(container.clientHeight, 750);

    this.renderer.resize(width, height);
  }

  public start(): void {
    // Attach input handler
    this.inputHandler.attach();

    // Start game engine
    this.engine.start(1);

    // Start background music
    soundManager.playBackgroundMusic();

    // Start game loop
    if (!this.isRunning) {
      this.isRunning = true;
      this.gameLoop();
    }

    // Hide start screen if present
    const startScreen = document.getElementById('start-screen');
    if (startScreen) {
      startScreen.style.display = 'none';
    }
  }

  private gameLoop(): void {
    const loop = (currentTime: number) => {
      // Update input (DAS processing)
      this.inputHandler.update();

      // Update game engine
      this.engine.update(currentTime);

      // Render
      this.renderer.render(this.engine.getBoard(), this.engine.getState());

      // Continue loop
      this.animationFrameId = requestAnimationFrame(loop);
    };

    this.animationFrameId = requestAnimationFrame(loop);
  }

  public stop(): void {
    this.isRunning = false;
    cancelAnimationFrame(this.animationFrameId);
    this.inputHandler.detach();
    this.commentary.stop();
    soundManager.stopBackgroundMusic();
  }

  // Public methods for configuration
  public setProvider(provider: 'ollama' | 'anthropic' | 'auto'): void {
    this.commentary.setProvider(provider);
    localStorage.setItem('llm_provider', provider);
  }

  public setOllamaConfig(endpoint: string, model: string): void {
    this.commentary.setOllamaConfig(endpoint, model);
    localStorage.setItem('ollama_endpoint', endpoint);
    localStorage.setItem('ollama_model', model);
  }

  public setAnthropicApiKey(apiKey: string): void {
    this.commentary.setAnthropicApiKey(apiKey);
    localStorage.setItem('anthropic_api_key', apiKey);
  }
}

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const game = new TetrisGame();

  // Expose to window for debugging and configuration
  (window as unknown as { tetris: TetrisGame }).tetris = game;
});

// Export for potential external access
export { TetrisGame };
