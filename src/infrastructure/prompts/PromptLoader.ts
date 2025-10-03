import fs from 'fs';
import path from 'path';

/**
 * Prompt 加载器
 */
export class PromptLoader {
  private promptsDir: string;

  constructor(promptsDir: string) {
    this.promptsDir = promptsDir;
  }

  /**
   * 加载 prompt 文件
   */
  load(filename: string, variables?: Record<string, string>): string {
    const filePath = path.join(this.promptsDir, filename);

    if (!fs.existsSync(filePath)) {
      throw new Error(`Prompt file not found: ${filePath}`);
    }

    let content = fs.readFileSync(filePath, 'utf-8');

    // 自动注入当前日期
    const currentDate = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    const allVariables = {
      current_date: currentDate,
      ...variables
    };

    // 替换变量
    Object.entries(allVariables).forEach(([key, value]) => {
      content = content.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
    });

    return content;
  }

  /**
   * 加载工具定义（JSON 文件）
   */
  loadToolDefinition(filename: string): any {
    const filePath = path.join(this.promptsDir, 'tools', filename);

    if (!fs.existsSync(filePath)) {
      throw new Error(`Tool definition file not found: ${filePath}`);
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content);
  }
}
