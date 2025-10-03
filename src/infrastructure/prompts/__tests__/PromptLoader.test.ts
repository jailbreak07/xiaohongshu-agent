import { describe, it, expect, beforeEach } from 'vitest';
import { PromptLoader } from '../PromptLoader.js';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

describe('PromptLoader', () => {
  let tempDir: string;
  let promptLoader: PromptLoader;

  beforeEach(async () => {
    // Create temporary directory for test prompts
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'prompt-test-'));
    promptLoader = new PromptLoader(tempDir);
  });

  it('should load a prompt file', async () => {
    const testPrompt = 'This is a test prompt';
    await fs.writeFile(path.join(tempDir, 'test.md'), testPrompt, 'utf-8');

    const result = promptLoader.load('test.md');

    expect(result).toBe(testPrompt);
  });

  it('should replace variables in prompts', async () => {
    const template = 'Hello {name}, welcome to {place}!';
    await fs.writeFile(path.join(tempDir, 'template.md'), template, 'utf-8');

    const result = promptLoader.load('template.md', {
      name: 'Alice',
      place: 'Wonderland'
    });

    expect(result).toBe('Hello Alice, welcome to Wonderland!');
  });

  it('should load JSON tool definitions', async () => {
    const toolDef = {
      name: 'test_tool',
      description: 'A test tool',
      input_schema: {
        type: 'object',
        properties: {
          input: { type: 'string' }
        },
        required: ['input']
      }
    };

    // Create tools subdirectory
    await fs.mkdir(path.join(tempDir, 'tools'), { recursive: true });
    await fs.writeFile(path.join(tempDir, 'tools', 'tool.json'), JSON.stringify(toolDef), 'utf-8');

    // loadToolDefinition already adds 'tools/' prefix, so just pass 'tool.json'
    const result = promptLoader.loadToolDefinition('tool.json');

    expect(result).toEqual(toolDef);
    expect(result.name).toBe('test_tool');
  });

  it('should throw error for non-existent files', () => {
    expect(() => promptLoader.load('non_existent.md')).toThrow();
  });
});
