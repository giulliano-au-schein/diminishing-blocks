#!/bin/bash

# Tetris AI Commentary - Docker Setup Script
# This script sets up all dependencies for the game

set -e

echo "🎮 Tetris with AI Commentary - Docker Setup"
echo "============================================"
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo -e "${RED}Error: Docker is not running. Please start Docker Desktop first.${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Docker is running${NC}"

# Start the services
echo ""
echo "🚀 Starting services..."
docker compose up -d ollama chatterbox

# Wait for Ollama to be ready
echo ""
echo "⏳ Waiting for Ollama to be ready..."
until curl -s http://localhost:11434/ > /dev/null 2>&1; do
    sleep 2
    echo "   Still waiting for Ollama..."
done
echo -e "${GREEN}✓ Ollama is ready${NC}"

# Pull the Qwen2.5 model
echo ""
echo "📦 Pulling Qwen2.5 model for AI commentary..."
echo "   (This may take a few minutes on first run)"
docker exec -it $(docker compose ps -q ollama) ollama pull qwen2.5

echo -e "${GREEN}✓ Qwen2.5 model ready${NC}"

# Wait for Chatterbox to be ready
echo ""
echo "⏳ Waiting for Chatterbox TTS to be ready..."
until curl -s http://localhost:8000/docs > /dev/null 2>&1; do
    sleep 2
    echo "   Still waiting for Chatterbox..."
done
echo -e "${GREEN}✓ Chatterbox TTS is ready${NC}"

# Start the Tetris game
echo ""
echo "🎮 Starting Tetris game..."
docker compose up -d tetris

# Wait for Vite to be ready
echo ""
echo "⏳ Waiting for game server to start..."
until curl -s http://localhost:5173/ > /dev/null 2>&1; do
    sleep 2
    echo "   Still waiting for game server..."
done

echo ""
echo "============================================"
echo -e "${GREEN}🎉 Setup complete!${NC}"
echo ""
echo "🎮 Game:        http://localhost:5173"
echo "🤖 Ollama:      http://localhost:11434"
echo "🗣️  Chatterbox:  http://localhost:8000"
echo ""
echo "To stop all services: docker compose down"
echo "To view logs: docker compose logs -f"
echo ""
