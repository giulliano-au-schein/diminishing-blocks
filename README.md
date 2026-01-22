# 🎮 Tetris with AI Trash-Talk Commentary

A browser-based Tetris game that roasts your gameplay in real-time using AI-powered snarky voice commentary.

> *"One line? That's it?"* — Your AI Commentator

---

## Features

- **Classic Tetris Gameplay** — SRS rotation, 7-bag randomizer, ghost piece, hold queue
- **AI Commentary** — Snarky real-time comments powered by LLM (local or cloud)
- **Voice Output** — Text-to-speech delivers the trash-talk aloud
- **Procedural Audio** — All sound effects generated with Web Audio API
- **Modern Stack** — TypeScript, Vite, HTML5 Canvas

### AI Provider Support

| Provider | Type | Model | Setup |
|----------|------|-------|-------|
| **Ollama** | Local | Qwen2.5 | Free, private, requires install |
| **Anthropic** | Cloud | Claude Haiku | API key required |

### Voice Provider Support

| Provider | Type | Feature | Setup |
|----------|------|---------|-------|
| **Chatterbox** | Local | Voice Cloning | Clones voice from `src/audio/voice.mp3` |
| **Web Speech** | Browser | Standard TTS | No setup required |

The game auto-detects available providers and falls back gracefully.

---

## Quick Start

```bash
# Install dependencies
npm install

# Start dev server (http://localhost:3000)
npm run dev
```

### Optional: Local AI Setup

```bash
# Install Ollama (macOS)
brew install ollama

# Pull the model and run
ollama pull qwen2.5
ollama serve
```

### Optional: Voice Cloning with Chatterbox

For custom voice commentary using voice cloning:

```bash
# Clone and install Chatterbox TTS Server
git clone https://github.com/devnen/Chatterbox-TTS-Server.git
cd Chatterbox-TTS-Server
pip install -r requirements.txt

# Start the server (runs on port 8000)
python server.py
```

The game will use `src/audio/voice.mp3` as the reference audio for voice cloning. Replace this file with any voice sample you want to clone.

The game will automatically detect both Ollama (for LLM) and Chatterbox (for TTS) and use them for commentary.

---

## Controls

| Action | Keys |
|--------|------|
| Move | `←` `→` or `A` `D` |
| Soft Drop | `↓` or `S` |
| Hard Drop | `Space` |
| Rotate CW | `↑` or `X` |
| Rotate CCW | `Z` |
| Hold | `C` or `Shift` |
| Pause | `P` or `Esc` |

---

## Commentary Examples

The AI commentator has opinions about your gameplay:

| Event | Example Commentary |
|-------|-------------------|
| Single line | *"Wow, a single. Revolutionary."* |
| Tetris | *"A Tetris! Finally, some competence!"* |
| Hard drop | *"SLAM! Aggressive. I like it."* |
| Near death | *"I can smell the panic from here."* |
| Game over | *"You died as you lived: poorly."* |

---

## Project Structure

```
src/
├── main.ts              # Game orchestrator
├── core/                # Game logic (engine, board, pieces, scoring)
├── render/              # Canvas rendering
├── input/               # Keyboard handling with DAS
├── audio/               # Procedural sound synthesis
└── commentary/          # LLM integration + TTS
```

---

## Architecture Highlights

This codebase demonstrates several clean architecture patterns:

- **Event-Driven Design** — Game engine emits typed events, subscribers react independently
- **Provider Abstraction** — LLM providers behind common interface with auto-fallback
- **Separation of Concerns** — Core game logic has zero I/O dependencies
- **DAS Implementation** — Professional-grade input handling (170ms delay, 50ms ARR)

See [DOCUMENTATION.md](./DOCUMENTATION.md) for the full technical deep-dive.

---

## Scripts

```bash
npm run dev        # Development server
npm run build      # Production build
npm run preview    # Preview production build
npm run test       # Unit tests (watch mode)
npm run test:run   # Unit tests (single run)
npm run test:e2e   # E2E tests with Playwright
npm run test:all   # Run all tests
```

---

## Testing

The project has comprehensive test coverage with both unit and E2E tests.

### Unit Tests (Vitest)

133 tests covering core game logic:

| Module | Tests | Coverage |
|--------|-------|----------|
| `Scorer` | 23 | Scoring, combos, levels, drop intervals |
| `Tetromino` | 30 | Shapes, rotation, wall kicks, 7-bag randomizer |
| `Board` | 32 | Grid, collision, line clearing, game over |
| `GameEngine` | 48 | State machine, movement, controls, events |

```bash
npm run test       # Watch mode
npm run test:run   # Single run
```

### E2E Tests (Playwright)

26 tests covering user flows:

- **Start Screen** — Title, buttons, provider status
- **Configuration** — LLM settings, TTS settings, localStorage persistence
- **Game Controls** — Arrow keys, WASD, rotation, hold, pause
- **Game Flow** — Start, play, game over, restart
- **Responsive Design** — Mobile and tablet viewports

```bash
npm run test:e2e      # Run E2E tests
npm run test:e2e:ui   # Interactive UI mode
```

---

## Configuration

Commentary settings are saved in localStorage and configurable via the start screen:

**LLM Providers (Commentary Generation):**
- **Provider Selection** — Auto / Ollama / Anthropic
- **Ollama Endpoint** — Custom server URL
- **Anthropic API Key** — For cloud fallback

**Voice Providers (Text-to-Speech):**
- **TTS Provider** — Auto / Chatterbox / Web Speech
- **Chatterbox URL** — Local server URL (default: `http://localhost:8000`)
- **Voice Reference** — Uses `src/audio/voice.mp3` for cloning

**General:**
- **Voice Toggle** — Enable/disable TTS

---

## Tech Stack

- **TypeScript** — Type-safe game logic
- **Vite** — Fast dev server and bundler
- **HTML5 Canvas** — Hardware-accelerated rendering
- **Web Audio API** — Procedural sound generation
- **Web Speech API** — Text-to-speech output
- **Ollama / Anthropic** — LLM commentary generation
- **Vitest** — Unit testing with jsdom
- **Playwright** — E2E browser testing

---

## License

MIT

---

*Built with TypeScript, Canvas, and a questionable sense of humor.*
