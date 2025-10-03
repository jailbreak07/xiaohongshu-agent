import OpenAI from 'openai';
import { LLMProvider } from './LLMProvider.interface.js';
import { Message, LLMResponse, ContentBlock, ToolDefinition } from '@core/types';

/**
 * OpenRouter Provider
 * 使用 OpenAI SDK 兼容的 API 格式
 */
export class OpenRouterProvider implements LLMProvider {
  private client: OpenAI;
  private model: string;

  constructor(config: {
    apiKey: string;
    model: string;
    maxTokens?: number;
    temperature?: number;
    siteUrl?: string;
    siteName?: string;
  }) {
    this.client = new OpenAI({
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey: config.apiKey,
      defaultHeaders: {
        ...(config.siteUrl && { 'HTTP-Referer': config.siteUrl }),
        ...(config.siteName && { 'X-Title': config.siteName })
      }
    });

    this.model = config.model;
  }

  async chat(params: {
    systemPrompt?: string;
    messages: Message[];
    tools?: ToolDefinition[];
    maxTokens?: number;
    temperature?: number;
    timeout?: number; // 超时时间（毫秒）
  }): Promise<LLMResponse> {
    // 转换消息格式为 OpenAI 格式
    const openaiMessages = this.convertMessages(params.systemPrompt, params.messages);

    // 转换工具定义为 OpenAI 格式
    const tools = params.tools?.map((tool) => ({
      type: 'function' as const,
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.input_schema as Record<string, unknown>
      }
    }));

    // 创建超时 Promise
    const timeoutMs = params.timeout || 120000; // 默认 2 分钟
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`LLM request timeout after ${timeoutMs}ms`));
      }, timeoutMs);
    });

    // 调用 OpenRouter API（带超时）
    const apiCall = this.client.chat.completions.create({
      model: this.model,
      messages: openaiMessages,
      ...(tools && tools.length > 0 && { tools, tool_choice: 'auto' }),
      max_tokens: params.maxTokens,
      temperature: params.temperature
    });

    const response = await Promise.race([apiCall, timeoutPromise]);

    // 转换响应为统一格式
    return this.normalizeResponse(response);
  }

  /**
   * 转换消息格式
   */
  private convertMessages(
    systemPrompt: string | undefined,
    messages: Message[]
  ): OpenAI.Chat.ChatCompletionMessageParam[] {
    const result: OpenAI.Chat.ChatCompletionMessageParam[] = [];

    // 添加系统提示
    if (systemPrompt) {
      result.push({
        role: 'system',
        content: systemPrompt
      });
    }

    // 转换消息
    for (const msg of messages) {
      if (msg.role === 'user') {
        // User 消息
        if (typeof msg.content === 'string') {
          result.push({
            role: 'user',
            content: msg.content
          });
        } else if (Array.isArray(msg.content)) {
          // 处理包含 tool_result 的消息
          const toolResults = msg.content.filter((block) => block.type === 'tool_result');

          if (toolResults.length > 0) {
            // OpenAI 格式：tool results 需要单独的 tool 角色消息
            for (const toolResult of toolResults) {
              result.push({
                role: 'tool',
                tool_call_id: toolResult.tool_use_id,
                content: typeof toolResult.content === 'string' ? toolResult.content : JSON.stringify(toolResult.content)
              });
            }
          } else {
            // 普通的 content blocks
            const textContent = msg.content
              .filter((block) => block.type === 'text')
              .map((block: any) => block.text)
              .join('\n');

            if (textContent) {
              result.push({
                role: 'user',
                content: textContent
              });
            }
          }
        }
      } else if (msg.role === 'assistant') {
        // Assistant 消息
        if (typeof msg.content === 'string') {
          result.push({
            role: 'assistant',
            content: msg.content
          });
        } else if (Array.isArray(msg.content)) {
          const textBlocks = msg.content.filter((block) => block.type === 'text');
          const toolUseBlocks = msg.content.filter((block) => block.type === 'tool_use');

          const textContent =
            textBlocks.length > 0 ? textBlocks.map((block: any) => block.text).join('\n') : null;

          const toolCalls =
            toolUseBlocks.length > 0
              ? toolUseBlocks.map((block: any) => ({
                  id: block.id,
                  type: 'function' as const,
                  function: {
                    name: block.name,
                    arguments: JSON.stringify(block.input)
                  }
                }))
              : undefined;

          result.push({
            role: 'assistant',
            content: textContent,
            ...(toolCalls && { tool_calls: toolCalls })
          });
        }
      }
    }

    return result;
  }

  /**
   * 标准化响应格式
   */
  private normalizeResponse(response: OpenAI.Chat.Completions.ChatCompletion): LLMResponse {
    const choice = response.choices[0];
    const content: ContentBlock[] = [];

    // 添加文本内容
    if (choice.message.content) {
      content.push({
        type: 'text',
        text: choice.message.content
      });
    }

    // 添加工具调用
    if (choice.message.tool_calls) {
      for (const toolCall of choice.message.tool_calls) {
        if (toolCall.type === 'function') {
          try {
            content.push({
              type: 'tool_use',
              id: toolCall.id,
              name: toolCall.function.name,
              input: JSON.parse(toolCall.function.arguments)
            });
          } catch (error: any) {
            // 记录详细的错误现场，便于排查
            console.error(`[OpenRouter] JSON parse failed for tool ${toolCall.function.name}`);
            console.error(`Error:`, error.message);
            console.error(`Raw arguments:`, toolCall.function.arguments);
            // 重新throw，不掩盖问题
            throw new Error(`Failed to parse tool call arguments for ${toolCall.function.name}: ${error.message}`);
          }
        }
      }
    }

    return {
      model: response.model,
      role: 'assistant',
      content,
      stopReason: this.mapFinishReason(choice.finish_reason),
      usage: {
        inputTokens: response.usage?.prompt_tokens || 0,
        outputTokens: response.usage?.completion_tokens || 0
      }
    };
  }

  /**
   * 映射 finish_reason
   */
  private mapFinishReason(finishReason: string | null | undefined): 'end_turn' | 'tool_use' | 'max_tokens' {
    switch (finishReason) {
      case 'tool_calls':
        return 'tool_use';
      case 'length':
        return 'max_tokens';
      default:
        return 'end_turn';
    }
  }
}
