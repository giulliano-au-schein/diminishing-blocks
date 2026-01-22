# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A browser-based Tetris game built with TypeScript and HTML5 Canvas, featuring AI-powered snarky voice commentary. The game implements standard Tetris mechanics with SRS (Super Rotation System) and includes a multi-provider LLM system for generating real-time commentary.

## Commands

```bash
# Development server (runs on port 3000)
npm run dev

# Production build
npm run build

# Run tests
npm run test        # Watch mode
npm run test:run    # Single run
```

## Architecture

### Core Game Loop (`src/main.ts`)
The `TetrisGame` class orchestrates all components:
- Initializes `GameEngine`, `Renderer`, `KeyboardHandler`, and `CommentaryManager`
- Runs the game loop via `requestAnimationFrame`
- Handles event routing between game engine and audio/commentary systems

### Game Core (`src/core/`)
- **GameEngine.ts**: Central game state machine handling piece spawning, movement, rotation, collision, and lock delay. Emits events (`lineClear`, `hardDrop`, `gameOver`, etc.) consumed by audio and commentary systems.
- **Board.ts**: 10x22 grid (20 visible + 2 buffer rows for spawning). Handles collision detection, line clearing, and ghost piece calculation.
- **Tetromino.ts**: Defines all 7 piece types with SRS rotation states and wall kick data. Includes `PieceBag` class implementing 7-bag randomizer.
- **Scorer.ts**: Scoring system with combo bonuses, back-to-back Tetris tracking, and level-based gravity calculation.

### Rendering (`src/render/Renderer.ts`)
Canvas-based renderer drawing the board, pieces, ghost preview, hold/next panels, and visual effects (line clear animation, screen shake).

### Input (`src/input/KeyboardHandler.ts`)
Implements DAS (Delayed Auto Shift) with configurable ARR for responsive controls. Supports both arrow keys and WASD.

### Commentary System (`src/commentary/`)
Multi-layered AI commentary with TTS output:
- **CommentaryManager.ts**: Rate-limits and prioritizes commentary based on event importance (Tetris > single line clear)
- **CommentaryEngine.ts**: Generates comments via LLM or falls back to pre-written responses
- **LLMProvider.ts**: Abstraction supporting Ollama (local Qwen2.5) and Anthropic Claude, with auto-detection
- **TTSEngine.ts**: Web Speech API wrapper for voice output

### Audio (`src/audio/SoundManager.ts`)
Procedurally generated sounds using Web Audio API oscillators. No external audio files needed.

## Key Patterns

- **Event-driven**: `GameEngine.onEvent()` callback pattern for decoupled audio/commentary
- **Singleton pattern**: `soundManager` and `getCommentaryManager()` for global access
- **Provider abstraction**: LLM providers implement common interface for easy swapping
- **Configuration persistence**: LLM settings stored in localStorage

## Game Constants

Board: 10 wide x 20 visible (22 total with buffer)
Lock delay: 500ms with 15-move reset limit
DAS: 170ms delay, 50ms repeat interval
Gravity: 1000ms at level 1, decreasing 80ms per level (min 50ms)
