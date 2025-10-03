import { ToolExecutor, ToolDefinition } from '@core/types';
import { MCPClient } from '../mcp/index.js';
import { Logger } from '../logging/index.js';

/**
 * MCP Tool Adapter - 将MCP工具包装为ToolExecutor接口
 */
export class MCPToolAdapter implements ToolExecutor {
  private logger: Logger;
  private toolDefinition: ToolDefinition;

  constructor(
    private mcpClient: MCPClient,
    private mcpToolName: string,
    mcpToolSchema: any
  ) {
    this.logger = new Logger(`MCPTool:${mcpToolName}`);

    // 转换MCP工具定义为ToolExecutor格式
    this.toolDefinition = {
      name: mcpToolSchema.name,
      description: mcpToolSchema.description || '',
      input_schema: mcpToolSchema.inputSchema || { type: 'object', properties: {}, required: [] }
    };
  }

  getDefinition(): ToolDefinition {
    return this.toolDefinition;
  }

  async execute(input: any): Promise<string> {
    try {
      const response = await this.mcpClient.callTool(this.mcpToolName, input);

      // MCP响应格式: { content: [ { type: 'text', text: '...' } ] }
      if (response.content && Array.isArray(response.content)) {
        const textBlocks = response.content
          .filter((block: any) => block.type === 'text')
          .map((block: any) => block.text);

        return textBlocks.join('\n\n');
      }

      // Fallback: 直接返回JSON字符串
      return JSON.stringify(response, null, 2);
    } catch (error: any) {
      this.logger.error(`Tool execution failed: ${error.message}`);
      return `Error executing ${this.mcpToolName}: ${error.message}`;
    }
  }
}
