import fs from 'fs/promises';
import path from 'path';
import { ToolExecutor, ToolDefinition } from '@core/types';

/**
 * Write 工具 - 保存文件
 */
export class WriteTool implements ToolExecutor {
  private outputDir: string;

  constructor(config: { outputDir: string }) {
    this.outputDir = config.outputDir;
  }

  getDefinition(): ToolDefinition {
    return {
      name: 'write',
      description: 'Write content to a Markdown file in the outputs directory',
      input_schema: {
        type: 'object',
        properties: {
          filename: {
            type: 'string',
            description: 'The filename to write (e.g., "content_strategy_analysis.md")'
          },
          content: {
            type: 'string',
            description: 'The Markdown content to write to the file'
          }
        },
        required: ['filename', 'content']
      }
    };
  }

  async execute(input: { filename: string; content: string }): Promise<string> {
    // 确保输出目录存在
    await fs.mkdir(this.outputDir, { recursive: true });

    const filePath = path.join(this.outputDir, input.filename);
    await fs.writeFile(filePath, input.content, 'utf-8');

    return `Analysis written to ${filePath}`;
  }
}
