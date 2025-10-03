/**
 * 消息角色类型
 */
export type MessageRole = 'user' | 'assistant' | 'system';

/**
 * 内容块类型
 */
export type ContentBlockType = 'text' | 'tool_use' | 'tool_result';

/**
 * 文本内容块
 */
export interface TextContentBlock {
  type: 'text';
  text: string;
}

/**
 * 工具使用内容块
 */
export interface ToolUseContentBlock {
  type: 'tool_use';
  id: string;
  name: string;
  input: Record<string, any>;
}

/**
 * 工具结果内容块
 */
export interface ToolResultContentBlock {
  type: 'tool_result';
  tool_use_id: string;
  content: string;
}

/**
 * 内容块联合类型
 */
export type ContentBlock = TextContentBlock | ToolUseContentBlock | ToolResultContentBlock;

/**
 * 消息类型
 */
export interface Message {
  role: MessageRole;
  content: string | ContentBlock[];
}

/**
 * 停止原因
 */
export type StopReason = 'end_turn' | 'tool_use' | 'max_tokens' | 'stop_sequence';

/**
 * Token 使用统计
 */
export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

/**
 * LLM 响应
 */
export interface LLMResponse {
  model?: string;
  role: 'assistant';
  content: ContentBlock[];
  stopReason: StopReason;
  usage?: TokenUsage;
}
