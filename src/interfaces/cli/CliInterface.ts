import readline from 'readline';
import { UIAdapter, UserInput, AgentOutput } from '../UIAdapter.interface.js';

/**
 * CLI 接口实现
 */
export class CliInterface implements UIAdapter {
  private rl: readline.Interface;

  constructor() {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
  }

  async getUserInput(prompt = '你: '): Promise<UserInput> {
    return new Promise((resolve) => {
      this.rl.question(prompt, (answer) => {
        resolve({
          message: answer.trim(),
          timestamp: new Date()
        });
      });
    });
  }

  showOutput(output: AgentOutput): void {
    const prefixMap: Record<typeof output.type, string> = {
      text: '助手',
      thinking: '💭 思考中',
      result: '✅ 结果',
      error: '❌ 错误'
    };

    const prefix = prefixMap[output.type];
    console.log(`\n${prefix}: ${output.message}\n`);
  }

  showProgress(message: string): void {
    console.log(`🔄 ${message}`);
  }

  async start(): Promise<void> {
    console.log('═══════════════════════════════════════');
    console.log('  小红书研究与写作助手');
    console.log('═══════════════════════════════════════');
    console.log('\n输入 "exit" 退出\n');
  }

  close(): void {
    console.log('\n再见！');
    this.rl.close();
  }
}
