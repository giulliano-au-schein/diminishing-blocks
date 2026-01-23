# 🎮 Trumtris — Tetris with Trump-Style Voice Commentary

A browser-based Tetris game featuring **330 pre-generated Trump-style voice-cloned audio clips** that comment on your gameplay in real-time.

> *"TETRIS! The best word! Beautiful! Nobody says Tetris like me!"* — Your Commentator

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/start-screen.png" alt="Start Screen" width="400">
  <img src="docs/screenshots/gameplay.png" alt="Gameplay" width="400">
</p>

---

## Features

- **Classic Tetris Gameplay** — SRS rotation, 7-bag randomizer, ghost piece, hold queue
- **Trump-Style Commentary** — 330 pre-generated voice-cloned audio clips
- **Zero Latency Audio** — Pre-generated WAV files play instantly on game events
- **Voice Cloning** — Audio generated with Chatterbox TTS from reference voice
- **Procedural Sound Effects** — All game sounds generated with Web Audio API
- **Modern Stack** — TypeScript, Vite, HTML5 Canvas

### Commentary Coverage

| Event Type | Audio Clips | Example |
|------------|-------------|---------|
| Single line | 30 | *"One line? Sad! I clear four lines, always."* |
| Double | 30 | *"Two lines cleared. Getting there. Maybe."* |
| Triple | 30 | *"Three lines! Now we're talking bigly!"* |
| Tetris | 30 | *"TETRIS! The best word! Beautiful!"* |
| Hard Drop | 30 | *"Boom! Hard drop! That's how winners play!"* |
| Hold | 30 | *"Holding? Strategic! Very strategic!"* |
| Level Up | 30 | *"Level up! We're winning so much!"* |
| Near Death | 30 | *"Getting dangerous! I love danger!"* |
| Game Over | 30 | *"Game over? Must be fake news!"* |
| Combo | 30 | *"Combo! Nobody does combos like me!"* |
| Slow Play | 30 | *"So slow! This is painful! Very painful!"* |

**Total: 330 voice-cloned audio files (~86MB)**

---

## Quick Start

```bash
# Install dependencies
npm install

# Start dev server (http://localhost:5173)
npm run dev
```

The game comes with all 330 pre-generated audio files ready to play. No additional setup required!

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

## Generating New Audio (Optional)

Want to generate your own voice-cloned commentary? Use the included Python script:

### Prerequisites

```bash
# Install Python 3.10 (required for Chatterbox compatibility)
brew install pyenv
pyenv install 3.10.14

# Create virtual environment
~/.pyenv/versions/3.10.14/bin/python -m venv .venv
source .venv/bin/activate

# Install Chatterbox TTS
pip install chatterbox-tts
```

### Generate Audio

```bash
# Activate virtual environment
source .venv/bin/activate

# Generate all 330 audio files (uses MPS on Apple Silicon)
python scripts/generate_commentary.py
```

The script:
- Generates 30 audio clips per event type (11 types)
- Uses `src/audio/voice.mp3` as the voice reference for cloning
- Saves WAV files to `src/audio/commentary/`
- Creates `manifest.json` for the game to load
- Skips existing files (resumable)

---

## Docker Setup (Optional)

For running Ollama (LLM) and other services:

```bash
# Start services
docker-compose up -d

# Check status
docker-compose ps
```

---

## Project Structure

```
src/
├── main.ts                    # Game orchestrator
├── core/                      # Game logic (engine, board, pieces, scoring)
├── render/                    # Canvas rendering
├── input/                     # Keyboard handling with DAS
├── audio/
│   ├── voice.mp3              # Voice reference for cloning
│   └── commentary/            # 330 pre-generated WAV files + manifest.json
└── commentary/
    ├── CommentaryManager.ts   # Coordinates playback
    ├── CommentaryEngine.ts    # Selects audio from pool
    └── PreGeneratedAudio.ts   # Manages audio pool with usage tracking

scripts/
└── generate_commentary.py     # Audio generation script
```

---

## Architecture Highlights

- **Pre-Generated Audio Pool** — 330 WAV files loaded at startup, tracked as used/unused
- **Auto-Reset Pool** — When all 30 clips for an event type are used, pool resets automatically
- **Event-Driven Design** — Game engine emits typed events, audio plays in response
- **Zero Latency** — Pre-generated audio plays instantly (no TTS generation delay)
- **Voice Cloning** — Chatterbox TTS with MPS acceleration on Apple Silicon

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

### Unit Tests (Vitest)

133 tests covering core game logic:

```bash
npm run test       # Watch mode
npm run test:run   # Single run
```

### E2E Tests (Playwright)

26 tests covering user flows:

```bash
npm run test:e2e      # Run E2E tests
npm run test:e2e:ui   # Interactive UI mode
```

---

## Tech Stack

- **TypeScript** — Type-safe game logic
- **Vite** — Fast dev server and bundler
- **HTML5 Canvas** — Hardware-accelerated rendering
- **Web Audio API** — Procedural sound generation
- **Chatterbox TTS** — Voice cloning for audio generation
- **Vitest** — Unit testing with jsdom
- **Playwright** — E2E browser testing

---

## License

MIT

---

*Built with TypeScript, Canvas, and tremendous energy. Believe me.*
