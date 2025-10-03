import { describe, it, expect } from 'vitest';
import { ConfigLoader } from '../ConfigLoader.js';

describe('ConfigLoader', () => {
  it('should load development config', () => {
    const config = ConfigLoader.load('development');

    expect(config).toBeDefined();
    expect(config.llm.provider).toBe('anthropic');
    expect(config.llm.model).toBe('claude-sonnet-4-5-20250929');
    expect(config.tools.write.enabled).toBe(true);
    expect(config.ui.type).toBe('cli');
    expect(config.prompts.dir).toBe('./prompts');
  });

  it('should replace environment variables', () => {
    const originalApiKey = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = 'test-api-key-123';

    const config = ConfigLoader.load('development');

    expect(config.llm.apiKey).toBe('test-api-key-123');

    // Restore original
    if (originalApiKey) {
      process.env.ANTHROPIC_API_KEY = originalApiKey;
    } else {
      delete process.env.ANTHROPIC_API_KEY;
    }
  });

  it('should throw error for non-existent environment', () => {
    expect(() => ConfigLoader.load('non_existent')).toThrow();
  });
});
