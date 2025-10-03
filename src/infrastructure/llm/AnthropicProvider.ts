import Anthropic from '@anthropic-ai/sdk';
import { LLMProvider } from './LLMProvider.interface.js';
import {
  Message,
  LLMResponse,
  ToolDefinition,
  ContentBlock,
  StopReason
} from '@core/types';

/**
 * Anthropic LLM Provider 实现
 */
export class AnthropicProvider implements LLMProvider {
  private client: Anthropic;
  private model: string;
  private defaultMaxTokens: number;
  private defaultTemperature: number;

  constructor(config: {
    apiKey: string;
    model?: string;
    maxTokens?: number;
    temperature?: number;
  }) {
    this.client = new Anthropic({ apiKey: config.apiKey });
    this.model = config.model || 'claude-sonnet-4-5-20250929';
    this.defaultMaxTokens = config.maxTokens || 8192;
    this.defaultTemperature = config.temperature || 0.7;
  }

  async chat(params: {
    systemPrompt?: string;
    messages: Message[];
    tools?: ToolDefinition[];
    maxTokens?: number;
    temperature?: number;
    timeout?: number; // 超时时间（毫秒）
  }): Promise<LLMResponse> {
    // 创建超时 Promise
    const timeoutMs = params.timeout || 120000; // 默认 2 分钟
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`LLM request timeout after ${timeoutMs}ms`));
      }, timeoutMs);
    });

    // 调用 Anthropic API（带超时）
    const apiCall = this.client.messages.create({
      model: this.model,
      max_tokens: params.maxTokens || this.defaultMaxTokens,
      temperature: params.temperature ?? this.defaultTemperature,
      system: params.systemPrompt,
      tools: params.tools as any[],
      messages: this.convertMessages(params.messages)
    });

    const response = await Promise.race([apiCall, timeoutPromise]);

    return this.normalizeResponse(response);
  }

  /**
   * 转换通用消息格式 → Anthropic 格式
   */
  private convertMessages(messages: Message[]): Anthropic.MessageParam[] {
    return messages.map((msg) => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content as any
    }));
  }

  /**
   * 转换 Anthropic 响应 → 通用格式
   */
  private normalizeResponse(response: Anthropic.Message): LLMResponse {
    return {
      model: response.model,
      role: 'assistant',
      content: response.content as ContentBlock[],
      stopReason: response.stop_reason as StopReason,
      usage: response.usage
        ? {
            inputTokens: response.usage.input_tokens,
            outputTokens: response.usage.output_tokens
          }
        : undefined
    };
  }
}
