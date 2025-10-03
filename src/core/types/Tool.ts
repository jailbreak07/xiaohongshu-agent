/**
 * 工具输入 Schema
 */
export interface ToolInputSchema {
  type: 'object';
  properties: Record<string, any>;
  required?: string[];
  [key: string]: any; // 允许额外的属性以兼容 OpenAI 格式
}

/**
 * 工具定义
 */
export interface ToolDefinition {
  name: string;
  description: string;
  input_schema: ToolInputSchema;
}

/**
 * 工具执行器接口
 */
export interface ToolExecutor {
  /**
   * 获取工具定义
   */
  getDefinition(): ToolDefinition;

  /**
   * 执行工具
   */
  execute(input: Record<string, any>): Promise<string>;
}
