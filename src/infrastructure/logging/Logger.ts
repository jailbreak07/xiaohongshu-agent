import fs from 'fs';
import path from 'path';

/**
 * 日志级别
 */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3
}

/**
 * 日志配置
 */
interface LogConfig {
  level: LogLevel;
  consoleOutput: boolean;
  fileOutput: boolean;
  logDir: string;
}

/**
 * LLM 请求日志
 */
interface LLMRequestLog {
  timestamp: string;
  requestId: string;
  provider: string;
  model: string;
  systemPrompt?: string;
  messages: any[];
  tools?: any[];
  maxTokens?: number;
  temperature?: number;
}

/**
 * LLM 响应日志
 */
interface LLMResponseLog {
  timestamp: string;
  requestId: string;
  model?: string;
  content: any[];
  stopReason: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
  durationMs: number;
}

/**
 * 工具调用日志
 */
interface ToolCallLog {
  timestamp: string;
  requestId: string;
  toolName: string;
  input: any;
  result?: string;
  error?: string;
  durationMs?: number;
}

/**
 * 日志管理器
 */
export class Logger {
  private static config: LogConfig = {
    level: LogLevel.INFO,
    consoleOutput: true,
    fileOutput: true,
    logDir: './logs'
  };

  private context: string;
  private static sessionId: string = new Date().toISOString().replace(/[:.]/g, '-');

  constructor(context: string) {
    this.context = context;
    this.ensureLogDir();
  }

  static configure(config: Partial<LogConfig>) {
    Logger.config = { ...Logger.config, ...config };
  }

  static setLevel(level: LogLevel) {
    Logger.config.level = level;
  }

  private ensureLogDir() {
    if (Logger.config.fileOutput && !fs.existsSync(Logger.config.logDir)) {
      fs.mkdirSync(Logger.config.logDir, { recursive: true });
    }
  }

  private writeToFile(filename: string, content: string) {
    if (!Logger.config.fileOutput) return;

    const filePath = path.join(Logger.config.logDir, filename);
    fs.appendFileSync(filePath, content + '\n', 'utf-8');
  }

  private formatJson(obj: any): string {
    return JSON.stringify(obj, null, 2);
  }

  debug(message: string, ...args: any[]) {
    if (Logger.config.level <= LogLevel.DEBUG && Logger.config.consoleOutput) {
      console.log(`🔍 [DEBUG] [${this.context}] ${message}`, ...args);
    }
  }

  info(message: string, ...args: any[]) {
    if (Logger.config.level <= LogLevel.INFO && Logger.config.consoleOutput) {
      console.log(`ℹ️  [INFO] [${this.context}] ${message}`, ...args);
    }
  }

  warn(message: string, ...args: any[]) {
    if (Logger.config.level <= LogLevel.WARN && Logger.config.consoleOutput) {
      console.warn(`⚠️  [WARN] [${this.context}] ${message}`, ...args);
    }
  }

  error(message: string, error?: any) {
    if (Logger.config.level <= LogLevel.ERROR && Logger.config.consoleOutput) {
      console.error(`❌ [ERROR] [${this.context}] ${message}`, error);
    }
  }

  /**
   * 记录 LLM 请求（详细）
   */
  logLLMRequest(params: {
    requestId: string;
    provider: string;
    model: string;
    systemPrompt?: string;
    messages: any[];
    tools?: any[];
    maxTokens?: number;
    temperature?: number;
  }): void {
    const log: LLMRequestLog = {
      timestamp: new Date().toISOString(),
      ...params
    };

    // 控制台输出（简洁）
    if (Logger.config.consoleOutput) {
      console.log(`\n${'='.repeat(80)}`);
      console.log(`📤 [LLM REQUEST] ${params.provider}/${params.model}`);
      console.log(`   Request ID: ${params.requestId}`);
      console.log(`   Messages: ${params.messages.length}`);
      console.log(`   Tools: ${params.tools?.length || 0}`);
      console.log(`   Max Tokens: ${params.maxTokens || 'default'}`);

      if (Logger.config.level <= LogLevel.DEBUG) {
        console.log(`\n   System Prompt (${params.systemPrompt?.length || 0} chars):`);
        if (params.systemPrompt) {
          console.log(`   ${params.systemPrompt.substring(0, 200)}...`);
        }
        console.log(`\n   Messages:`);
        params.messages.forEach((msg, i) => {
          const preview = typeof msg.content === 'string'
            ? msg.content.substring(0, 100)
            : JSON.stringify(msg.content).substring(0, 100);
          console.log(`   [${i}] ${msg.role}: ${preview}...`);
        });
      }
      console.log(`${'='.repeat(80)}\n`);
    }

    // 文件输出（完整 JSON）
    if (Logger.config.fileOutput) {
      const filename = `llm-request-${params.requestId}.json`;
      this.writeToFile(filename, this.formatJson(log));

      // 同时写入总日志
      this.writeToFile(`session-${Logger.sessionId}.log`,
        `[${log.timestamp}] REQUEST ${params.requestId} - ${params.provider}/${params.model}`
      );
    }
  }

  /**
   * 记录 LLM 响应（详细）
   */
  logLLMResponse(params: {
    requestId: string;
    model?: string;
    content: any[];
    stopReason: string;
    usage?: { inputTokens: number; outputTokens: number };
    durationMs: number;
  }): void {
    const log: LLMResponseLog = {
      timestamp: new Date().toISOString(),
      ...params
    };

    // 控制台输出（简洁）
    if (Logger.config.consoleOutput) {
      console.log(`\n${'='.repeat(80)}`);
      console.log(`📥 [LLM RESPONSE] ${params.model || 'unknown'}`);
      console.log(`   Request ID: ${params.requestId}`);
      console.log(`   Duration: ${params.durationMs}ms`);
      console.log(`   Stop Reason: ${params.stopReason}`);
      if (params.usage) {
        console.log(`   Tokens: ${params.usage.inputTokens} in + ${params.usage.outputTokens} out = ${params.usage.inputTokens + params.usage.outputTokens} total`);
      }
      console.log(`   Content Blocks: ${params.content.length}`);

      if (Logger.config.level <= LogLevel.DEBUG) {
        console.log(`\n   Content:`);
        params.content.forEach((block, i) => {
          if (block.type === 'text') {
            console.log(`   [${i}] text: ${block.text.substring(0, 200)}...`);
          } else if (block.type === 'tool_use') {
            console.log(`   [${i}] tool_use: ${block.name}`);
            console.log(`       input: ${JSON.stringify(block.input).substring(0, 100)}...`);
          }
        });
      }
      console.log(`${'='.repeat(80)}\n`);
    }

    // 文件输出（完整 JSON）
    if (Logger.config.fileOutput) {
      const filename = `llm-response-${params.requestId}.json`;
      this.writeToFile(filename, this.formatJson(log));

      // 同时写入总日志
      const tokensInfo = params.usage
        ? `${params.usage.inputTokens}+${params.usage.outputTokens}`
        : 'N/A';
      this.writeToFile(`session-${Logger.sessionId}.log`,
        `[${log.timestamp}] RESPONSE ${params.requestId} - ${params.durationMs}ms, tokens: ${tokensInfo}, stop: ${params.stopReason}`
      );
    }
  }

  /**
   * 记录工具调用
   */
  logToolCall(params: {
    requestId: string;
    toolName: string;
    input: any;
    result?: string;
    error?: string;
    durationMs?: number;
  }): void {
    const log: ToolCallLog = {
      timestamp: new Date().toISOString(),
      ...params
    };

    // 控制台输出
    if (Logger.config.consoleOutput) {
      const status = params.error ? '❌ FAILED' : '✅ SUCCESS';
      console.log(`\n${'─'.repeat(80)}`);
      console.log(`🔧 [TOOL CALL] ${params.toolName} - ${status}`);
      console.log(`   Request ID: ${params.requestId}`);
      if (params.durationMs) {
        console.log(`   Duration: ${params.durationMs}ms`);
      }

      if (Logger.config.level <= LogLevel.DEBUG) {
        console.log(`   Input: ${JSON.stringify(params.input, null, 2)}`);
        if (params.result) {
          console.log(`   Result (${params.result.length} chars): ${params.result.substring(0, 200)}...`);
        }
        if (params.error) {
          console.log(`   Error: ${params.error}`);
        }
      }
      console.log(`${'─'.repeat(80)}\n`);
    }

    // 文件输出
    if (Logger.config.fileOutput) {
      const filename = `tool-${params.toolName}-${Date.now()}.json`;
      this.writeToFile(filename, this.formatJson(log));

      const status = params.error ? 'ERROR' : 'SUCCESS';
      this.writeToFile(`session-${Logger.sessionId}.log`,
        `[${log.timestamp}] TOOL ${params.toolName} - ${status} (${params.durationMs || 0}ms)`
      );
    }
  }

  /**
   * 生成唯一的请求 ID
   */
  static generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

