import { test, expect } from '@playwright/test';

test.describe('Tetris Game', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test.describe('Start Screen', () => {
    test('should display title', async ({ page }) => {
      await expect(page.locator('#start-screen h1')).toHaveText('TETRIS');
    });

    test('should show start button', async ({ page }) => {
      await expect(page.locator('#start-button')).toBeVisible();
      await expect(page.locator('#start-button')).toHaveText('START GAME');
    });

    test('should display provider status', async ({ page }) => {
      await expect(page.locator('#provider-status')).toBeVisible();
    });

    test('should show AI commentary settings', async ({ page }) => {
      const details = page.locator('.llm-config details');
      await expect(details).toBeVisible();

      // Should have provider selection
      await expect(page.locator('#provider-select')).toBeVisible();
    });

    test('should have controls info section', async ({ page }) => {
      const controlsInfo = page.locator('.controls-info');
      await expect(controlsInfo).toBeVisible();
      await expect(controlsInfo.locator('h3')).toHaveText('Controls');
    });
  });

  test.describe('LLM Configuration', () => {
    test('should have provider selector with options', async ({ page }) => {
      const select = page.locator('#provider-select');
      await expect(select).toBeVisible();

      // Check options
      const options = select.locator('option');
      await expect(options).toHaveCount(3);
    });

    test('should have Ollama configuration inputs', async ({ page }) => {
      await expect(page.locator('#ollama-endpoint')).toBeVisible();
      await expect(page.locator('#ollama-model')).toBeVisible();
      await expect(page.locator('#save-ollama')).toBeVisible();
    });

    test('should have Anthropic API key input', async ({ page }) => {
      await expect(page.locator('#api-key-input')).toBeVisible();
      await expect(page.locator('#save-api-key')).toBeVisible();
    });

    test('should have TTS provider selector', async ({ page }) => {
      const select = page.locator('#tts-provider-select');
      await expect(select).toBeVisible();
    });

    test('should have commentary toggle', async ({ page }) => {
      const toggle = page.locator('#commentary-toggle');
      await expect(toggle).toBeVisible();
      await expect(toggle).toBeChecked();
    });

    test('should save Ollama endpoint to localStorage', async ({ page }) => {
      const endpoint = 'http://test:11434';
      const model = 'test-model';

      await page.locator('#ollama-endpoint').fill(endpoint);
      await page.locator('#ollama-model').fill(model);
      await page.locator('#save-ollama').click();

      const savedEndpoint = await page.evaluate(() =>
        localStorage.getItem('ollama_endpoint')
      );
      const savedModel = await page.evaluate(() =>
        localStorage.getItem('ollama_model')
      );

      expect(savedEndpoint).toBe(endpoint);
      expect(savedModel).toBe(model);
    });

    test('should save API key to localStorage', async ({ page }) => {
      const apiKey = 'sk-test-key';

      await page.locator('#api-key-input').fill(apiKey);
      await page.locator('#save-api-key').click();

      const savedKey = await page.evaluate(() =>
        localStorage.getItem('anthropic_api_key')
      );

      expect(savedKey).toBe(apiKey);
    });
  });

  test.describe('Game Start', () => {
    test('should hide start screen when game starts', async ({ page }) => {
      // Click start button
      await page.locator('#start-button').click();

      // Either loading screen or game should be visible
      // (depending on LLM availability)
      await expect(page.locator('#start-screen')).toBeHidden({ timeout: 10000 });
    });

    test('should show canvas when game starts', async ({ page }) => {
      await page.locator('#start-button').click();

      // Wait for start screen to hide
      await expect(page.locator('#start-screen')).toBeHidden({ timeout: 10000 });

      // Canvas should be visible
      await expect(page.locator('#game-canvas')).toBeVisible();
    });
  });

  test.describe('Game Controls', () => {
    test.beforeEach(async ({ page }) => {
      // Start the game
      await page.locator('#start-button').click();
      await expect(page.locator('#start-screen')).toBeHidden({ timeout: 10000 });
    });

    test('should respond to left arrow key', async ({ page }) => {
      // Press left arrow - game should not crash
      await page.keyboard.press('ArrowLeft');
      // Canvas should still be visible
      await expect(page.locator('#game-canvas')).toBeVisible();
    });

    test('should respond to right arrow key', async ({ page }) => {
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('#game-canvas')).toBeVisible();
    });

    test('should respond to down arrow key', async ({ page }) => {
      await page.keyboard.press('ArrowDown');
      await expect(page.locator('#game-canvas')).toBeVisible();
    });

    test('should respond to up arrow key (rotate)', async ({ page }) => {
      await page.keyboard.press('ArrowUp');
      await expect(page.locator('#game-canvas')).toBeVisible();
    });

    test('should respond to space key (hard drop)', async ({ page }) => {
      await page.keyboard.press('Space');
      await expect(page.locator('#game-canvas')).toBeVisible();
    });

    test('should respond to P key (pause)', async ({ page }) => {
      await page.keyboard.press('KeyP');
      await expect(page.locator('#game-canvas')).toBeVisible();
    });

    test('should respond to C key (hold)', async ({ page }) => {
      await page.keyboard.press('KeyC');
      await expect(page.locator('#game-canvas')).toBeVisible();
    });

    test('should respond to WASD keys', async ({ page }) => {
      await page.keyboard.press('KeyA'); // Left
      await page.keyboard.press('KeyD'); // Right
      await page.keyboard.press('KeyS'); // Down
      await page.keyboard.press('KeyW'); // Rotate
      await expect(page.locator('#game-canvas')).toBeVisible();
    });
  });

  test.describe('Game Flow', () => {
    test('should allow restarting after game over', async ({ page }) => {
      // Start game
      await page.locator('#start-button').click();
      await expect(page.locator('#start-screen')).toBeHidden({ timeout: 10000 });

      // Force game over by hard dropping many times
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Space');
        await page.waitForTimeout(100);
      }

      // Press Enter to restart
      await page.keyboard.press('Enter');

      // Game should continue (canvas still visible)
      await expect(page.locator('#game-canvas')).toBeVisible();
    });
  });

  test.describe('Responsive Design', () => {
    test('should be visible on mobile viewport', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
      await expect(page.locator('#start-screen')).toBeVisible();
      await expect(page.locator('#start-button')).toBeVisible();
    });

    test('should be visible on tablet viewport', async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 });
      await expect(page.locator('#start-screen')).toBeVisible();
      await expect(page.locator('#start-button')).toBeVisible();
    });
  });
});

test.describe('Loading Screen', () => {
  test('should show loading elements when present', async ({ page }) => {
    await page.goto('/');

    // Loading screen exists but is hidden initially
    const loadingScreen = page.locator('#loading-screen');
    await expect(loadingScreen).toHaveClass(/hidden/);
  });
});
