import { Message, LLMResponse, ToolDefinition } from '@core/types';

/**
 * LLM Provider 接口
 */
export interface LLMProvider {
  /**
   * 发送消息并获取响应
   */
  chat(params: {
    systemPrompt?: string;
    messages: Message[];
    tools?: ToolDefinition[];
    maxTokens?: number;
    temperature?: number;
    timeout?: number; // 超时时间（毫秒）
  }): Promise<LLMResponse>;
}
