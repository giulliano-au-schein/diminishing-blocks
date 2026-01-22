# Tetris with AI Commentary - Technical Documentation

> A browser-based Tetris implementation featuring SRS rotation, procedural audio, and AI-powered snarky voice commentary.

---

## Table of Contents

1. [Overview](#overview)
2. [Getting Started](#getting-started)
3. [Architecture](#architecture)
4. [Game Mechanics](#game-mechanics)
5. [Commentary System](#commentary-system)
6. [Audio System](#audio-system)
7. [Input Handling](#input-handling)
8. [Configuration](#configuration)
9. [API Reference](#api-reference)

---

## Overview

This Tetris implementation combines classic gameplay with modern web technologies:

- **TypeScript** for type-safe game logic
- **HTML5 Canvas** for hardware-accelerated rendering
- **Web Audio API** for procedurally generated sound effects
- **Web Speech API** for text-to-speech commentary
- **Multi-provider LLM integration** for AI-generated commentary (Ollama/Anthropic)

### Unique Features

| Feature | Description |
|---------|-------------|
| SRS Rotation | Super Rotation System with full wall kick tables |
| AI Commentary | Real-time snarky comments powered by LLM |
| Voice Output | Text-to-speech delivers commentary aloud |
| Provider Fallback | Auto-detects Ollama (local) or falls back to Anthropic (cloud) |
| Procedural Audio | No audio files - all sounds synthesized at runtime |

---

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- (Optional) Ollama with Qwen2.5 for local AI commentary

### Installation

```bash
# Clone and install
cd revow
npm install

# Start development server (port 3000)
npm run dev

# Build for production
npm run build

# Run tests
npm run test        # Watch mode
npm run test:run    # Single run
```

### Optional: Local AI Setup

For privacy-focused local AI commentary:

```bash
# Install Ollama (macOS)
brew install ollama

# Pull the Qwen2.5 model
ollama pull qwen2.5

# Start Ollama server
ollama serve
```

The game auto-detects Ollama at `http://localhost:11434`.

---

## Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         TetrisGame                              │
│                        (src/main.ts)                            │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────────┐  │
│  │ GameEngine  │  │   Renderer   │  │   KeyboardHandler      │  │
│  │  (core/)    │  │  (render/)   │  │      (input/)          │  │
│  └──────┬──────┘  └──────────────┘  └────────────────────────┘  │
│         │ events                                                 │
│         ▼                                                        │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │              Event Subscribers                            │   │
│  │  ┌─────────────────┐    ┌─────────────────────────────┐  │   │
│  │  │  SoundManager   │    │    CommentaryManager        │  │   │
│  │  │   (audio/)      │    │      (commentary/)          │  │   │
│  │  └─────────────────┘    │  ┌─────────────────────────┐│  │   │
│  │                         │  │ LLMManager              ││  │   │
│  │                         │  │ ├─ OllamaProvider       ││  │   │
│  │                         │  │ └─ AnthropicProvider    ││  │   │
│  │                         │  └─────────────────────────┘│  │   │
│  │                         │  ┌─────────────────────────┐│  │   │
│  │                         │  │ TTSEngine               ││  │   │
│  │                         │  └─────────────────────────┘│  │   │
│  │                         └─────────────────────────────────┘  │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### Module Responsibilities

| Module | Path | Responsibility |
|--------|------|----------------|
| **Core** | `src/core/` | Pure game logic - no I/O dependencies |
| **Render** | `src/render/` | Canvas drawing, animations, visual effects |
| **Input** | `src/input/` | Keyboard handling with DAS/ARR |
| **Commentary** | `src/commentary/` | LLM integration, TTS, rate limiting |
| **Audio** | `src/audio/` | Procedural sound synthesis |

### Event-Driven Design

The `GameEngine` emits typed events that decouple game logic from side effects:

```typescript
// src/core/GameEngine.ts:26-33
export type GameEvent =
  | { type: 'lineClear'; lines: number; points: number }
  | { type: 'levelUp'; level: number }
  | { type: 'gameOver'; finalScore: number }
  | { type: 'pieceLock' }
  | { type: 'hardDrop'; cells: number }
  | { type: 'hold' }
  | { type: 'tetris' };
```

Subscribers react independently:
- **SoundManager**: Plays appropriate sound effect
- **CommentaryManager**: May generate and speak a comment (rate-limited)
- **Renderer**: Triggers visual effects (screen shake, line flash)

---

## Game Mechanics

### Board Dimensions

| Constant | Value | Location |
|----------|-------|----------|
| `BOARD_WIDTH` | 10 | `src/core/Board.ts:6` |
| `BOARD_HEIGHT` | 20 (visible) | `src/core/Board.ts:7` |
| `BOARD_HEIGHT_WITH_BUFFER` | 22 (total) | `src/core/Board.ts:8` |

The 2-row buffer zone at the top allows pieces to spawn above the visible playfield.

### Tetromino Types

Seven piece types with standard colors (`src/core/Tetromino.ts:20-28`):

| Type | Color | Hex |
|------|-------|-----|
| I | Cyan | `#00F0F0` |
| O | Yellow | `#F0F000` |
| T | Purple | `#A000F0` |
| S | Green | `#00F000` |
| Z | Red | `#F00000` |
| J | Blue | `#0000F0` |
| L | Orange | `#F0A000` |

### SRS Rotation System

Full Super Rotation System implementation with wall kicks (`src/core/Tetromino.ts:200-221`).

**Wall Kick Testing Order** (JLSTZ pieces, 0→1 rotation):
```typescript
[{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: 1 }, { x: 0, y: -2 }, { x: -1, y: -2 }]
```

The I-piece has separate wall kick tables due to its unique shape.

### 7-Bag Randomizer

The `PieceBag` class (`src/core/Tetromino.ts:251-290`) implements fair piece distribution:

- All 7 pieces shuffled (Fisher-Yates algorithm)
- Each piece appears exactly once per bag
- Maximum drought: 12 pieces between same type

### Scoring System

Base points (`src/core/Scorer.ts:12-17`):

| Lines | Points | Name |
|-------|--------|------|
| 1 | 100 | Single |
| 2 | 300 | Double |
| 3 | 500 | Triple |
| 4 | 800 | Tetris |

**Multipliers:**
- Level multiplier: `points × level`
- Combo bonus: `50 × combo × level`
- Back-to-back Tetris: `1.5× points`

**Drop bonuses:**
- Soft drop: 1 point per cell
- Hard drop: 2 points per cell

### Timing Constants

| Mechanic | Value | Location |
|----------|-------|----------|
| Lock delay | 500ms | `src/core/Scorer.ts:122-124` |
| Max lock moves | 15 | `src/core/GameEngine.ts:51` |
| Level 1 gravity | 1000ms | `src/core/Scorer.ts:112` |
| Gravity decrease/level | 80ms | `src/core/Scorer.ts:114` |
| Minimum gravity | 50ms | `src/core/Scorer.ts:113` |
| Lines per level | 10 | `src/core/Scorer.ts:24` |

**Gravity Formula:**
```typescript
speed = Math.max(50, 1000 - (level - 1) * 80)
```

---

## Commentary System

### Architecture

```
┌─────────────────────────────────────────────────────┐
│              CommentaryManager                       │
│  - Rate limiting (min 3s between comments)          │
│  - Event priority filtering                          │
│  - Context tracking (score, level, combo)           │
└────────────────────┬────────────────────────────────┘
                     │
        ┌────────────┴────────────┐
        ▼                         ▼
┌───────────────────┐    ┌─────────────────┐
│ CommentaryEngine  │    │    TTSEngine    │
│  - LLM generation │    │  - Web Speech   │
│  - Fallback pool  │    │  - Voice queue  │
└────────┬──────────┘    └─────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────┐
│                   LLMManager                         │
│  ┌─────────────────┐    ┌─────────────────────────┐ │
│  │ OllamaProvider  │    │   AnthropicProvider     │ │
│  │ (Local Qwen2.5) │    │   (Cloud Claude)        │ │
│  └─────────────────┘    └─────────────────────────┘ │
│         ▲                         ▲                  │
│         └────── Auto-detect ──────┘                  │
└─────────────────────────────────────────────────────┘
```

### Event Priority System

Events are prioritized for commentary (`src/commentary/CommentaryManager.ts:31-43`):

| Event | Priority | Behavior |
|-------|----------|----------|
| `gameOver` | 100 | Always commented |
| `tetris` | 90 | Almost always |
| `nearDeath` | 80 | High priority |
| `levelUp` | 70 | Override rate limit |
| `triple` | 60 | Often commented |
| `combo` | 55 | Often commented |
| `double` | 40 | Sometimes |
| `slowPlay` | 30 | Sometimes |
| `single` | 20 | Rarely (20% chance) |
| `hardDrop` | 15 | Rarely |
| `hold` | 10 | Rarely |

### LLM System Prompt

The AI commentator personality (`src/commentary/LLMProvider.ts:23-34`):

```
You are a snarky, witty AI commentator for a Tetris game.

Rules:
- Keep responses under 12 words
- Be sarcastic and diminishing, but not mean-spirited
- Reference the specific move type and context
- Occasionally acknowledge good plays with backhanded compliments
- Be funny and entertaining
- No emojis
- Vary your responses - don't repeat yourself

Personality: Think of a sports commentator who's seen too many
games and is slightly unimpressed by everything.
```

### Fallback Responses

When LLM is unavailable, pre-written responses are used (`src/commentary/CommentaryEngine.ts:35-118`):

```typescript
// Example fallback for Tetris
tetris: [
  "A Tetris! Finally, some competence!",
  "BOOM! That's what I'm talking about!",
  "Four lines! Did you hurt yourself?",
  // ...
]
```

The system tracks recently used responses to avoid repetition.

### Provider Configuration

| Provider | Endpoint | Model |
|----------|----------|-------|
| Ollama (default) | `http://localhost:11434` | `qwen2.5:latest` |
| Anthropic | `https://api.anthropic.com/v1/messages` | `claude-3-5-haiku-20241022` |

Configuration stored in `localStorage`:
- `llm_provider`: `'auto'` | `'ollama'` | `'anthropic'`
- `ollama_endpoint`: Custom endpoint URL
- `ollama_model`: Custom model name
- `anthropic_api_key`: API key for cloud access

---

## Audio System

### Procedural Sound Generation

All sounds are synthesized using Web Audio API oscillators (`src/audio/SoundManager.ts`).

| Sound | Frequency | Waveform | Duration |
|-------|-----------|----------|----------|
| Move | 200 Hz | Square | 50ms |
| Rotate | 300 Hz | Square | 80ms |
| Soft Drop | 150 Hz | Square | 100ms |
| Hard Drop | 100→80 Hz | Square | 150ms |
| Lock | 180 Hz | Triangle | 100ms |
| Hold | 440→550 Hz | Sine | 80ms |

### Line Clear Sounds

- **1-3 lines**: Ascending arpeggio based on `400 + lines × 100` Hz
- **Tetris (4 lines)**: C5→E5→G5→C6 major arpeggio

### Special Events

- **Level Up**: A4→C#5→E5→A5 (A major arpeggio)
- **Game Over**: G4→F4→D#4→C4 (descending)

---

## Input Handling

### Key Bindings

| Action | Keys | Location |
|--------|------|----------|
| Move Left | `←`, `A` | `src/input/KeyboardHandler.ts:18` |
| Move Right | `→`, `D` | Line 19 |
| Soft Drop | `↓`, `S` | Line 20 |
| Hard Drop | `Space` | Line 21 |
| Rotate CW | `↑`, `X` | Line 22 |
| Rotate CCW | `Z`, `Ctrl` | Line 23 |
| Hold | `C`, `Shift` | Line 24 |
| Pause | `Esc`, `P` | Line 25 |

### DAS (Delayed Auto Shift)

Professional-grade input handling (`src/input/KeyboardHandler.ts:29-30`):

| Parameter | Value | Description |
|-----------|-------|-------------|
| `DAS_DELAY` | 170ms | Initial delay before auto-repeat |
| `DAS_INTERVAL` | 50ms | Repeat interval (ARR) |

This enables rapid piece movement when keys are held, matching competitive Tetris standards.

---

## Configuration

### localStorage Keys

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `llm_provider` | string | `'auto'` | LLM provider selection |
| `ollama_endpoint` | string | `'http://localhost:11434'` | Ollama server URL |
| `ollama_model` | string | `'qwen2.5:latest'` | Ollama model name |
| `anthropic_api_key` | string | `''` | Anthropic API key |

### Vite Configuration

Development server runs on port 3000 (`vite.config.ts:8-10`).

### TypeScript Configuration

- Target: ES2020
- Strict mode enabled
- No unused locals/parameters allowed
- Module resolution: Bundler

---

## API Reference

### GameEngine

```typescript
class GameEngine {
  // Lifecycle
  start(startLevel?: number): void
  pause(): void
  resume(): void
  togglePause(): void
  update(currentTime: number): void

  // Movement
  moveLeft(): boolean
  moveRight(): boolean
  moveDown(): boolean
  softDrop(): boolean
  hardDrop(): void
  rotateClockwise(): boolean
  rotateCounterClockwise(): boolean
  hold(): boolean

  // State
  getState(): GameStats
  getBoard(): Board
  onEvent(callback: GameEventCallback): void
}
```

### Board

```typescript
class Board {
  reset(): void
  getGrid(): Cell[][]
  getVisibleGrid(): Cell[][]
  canPlace(tetromino: Tetromino, offsetX?: number, offsetY?: number): boolean
  lockPiece(tetromino: Tetromino): void
  clearLines(): number
  getCompletedLines(): number[]
  isGameOver(): boolean
  getGhostY(tetromino: Tetromino): number
}
```

### CommentaryManager

```typescript
class CommentaryManager {
  // Configuration
  setProvider(provider: 'ollama' | 'anthropic' | 'auto'): void
  setOllamaConfig(endpoint: string, model: string): void
  setAnthropicApiKey(apiKey: string): void
  setEnabled(enabled: boolean): void

  // Runtime
  handleGameEvent(event: GameEvent): Promise<void>
  updateContext(context: Partial<GameContext>): void
  getProviderStatus(): Promise<ProviderStatus>

  // TTS
  setVoice(voiceName: string): boolean
  setTTSConfig(rate: number, volume: number): void
  getAvailableVoices(): SpeechSynthesisVoice[]
  stop(): void
}
```

### SoundManager

```typescript
class SoundManager {
  // Playback
  playMove(): void
  playRotate(): void
  playDrop(): void
  playHardDrop(): void
  playLock(): void
  playLineClear(lines: number): void
  playLevelUp(): void
  playGameOver(): void
  playHold(): void

  // Control
  setVolume(volume: number): void
  getVolume(): number
  toggleMute(): boolean
  isMuted(): boolean
}
```

---

## File Structure

```
src/
├── main.ts                    # Entry point, TetrisGame orchestrator
├── core/
│   ├── Board.ts               # Grid management, collision detection
│   ├── GameEngine.ts          # Game loop, state machine
│   ├── Scorer.ts              # Points, levels, timing
│   └── Tetromino.ts           # Pieces, SRS rotation, 7-bag
├── render/
│   └── Renderer.ts            # Canvas rendering, visual effects
├── input/
│   └── KeyboardHandler.ts     # DAS/ARR input processing
├── audio/
│   └── SoundManager.ts        # Procedural sound synthesis
└── commentary/
    ├── CommentaryManager.ts   # Rate limiting, event routing
    ├── CommentaryEngine.ts    # LLM prompts, fallback responses
    ├── LLMProvider.ts         # Ollama/Anthropic abstraction
    └── TTSEngine.ts           # Web Speech API wrapper
```

---

*Documentation generated by the BMAD Party Mode team: Winston (Architect), Amelia (Developer), Paige (Technical Writer), Sally (UX Designer), and Mary (Business Analyst).*
