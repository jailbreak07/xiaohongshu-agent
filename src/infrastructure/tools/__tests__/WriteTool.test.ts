import { describe, it, expect, beforeEach } from 'vitest';
import { WriteTool } from '../WriteTool.js';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

describe('WriteTool', () => {
  let tempOutputDir: string;
  let writeTool: WriteTool;

  beforeEach(async () => {
    tempOutputDir = await fs.mkdtemp(path.join(os.tmpdir(), 'write-test-'));
    writeTool = new WriteTool({ outputDir: tempOutputDir });
  });

  it('should have correct tool definition', () => {
    const def = writeTool.getDefinition();

    expect(def.name).toBe('write');
    expect(def.description).toContain('Write content');
    expect(def.input_schema.required).toEqual(['filename', 'content']);
  });

  it('should write content to file', async () => {
    const filename = 'test_analysis.md';
    const content = '# Test Analysis\n\nThis is a test.';

    const result = await writeTool.execute({ filename, content });

    expect(result).toContain(filename);

    const filePath = path.join(tempOutputDir, filename);
    const fileContent = await fs.readFile(filePath, 'utf-8');
    expect(fileContent).toBe(content);
  });

  it('should create output directory if not exists', async () => {
    const newOutputDir = path.join(tempOutputDir, 'nested', 'dir');
    const newWriteTool = new WriteTool({ outputDir: newOutputDir });

    await newWriteTool.execute({
      filename: 'test.md',
      content: 'Content'
    });

    const filePath = path.join(newOutputDir, 'test.md');
    const exists = await fs
      .access(filePath)
      .then(() => true)
      .catch(() => false);

    expect(exists).toBe(true);
  });
});
