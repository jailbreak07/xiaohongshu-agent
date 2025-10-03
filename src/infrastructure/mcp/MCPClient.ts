import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { Logger } from '../logging/index.js';

/**
 * MCP Client - 连接到外部MCP服务器
 */
export class MCPClient {
  private client: Client;
  private transport: StdioClientTransport | null = null;
  private logger: Logger;

  constructor(private serverName: string) {
    this.client = new Client(
      {
        name: 'xiaohongshu-agent',
        version: '1.0.0'
      },
      {
        capabilities: {}
      }
    );
    this.logger = new Logger(`MCP:${serverName}`);
  }

  /**
   * 连接到MCP服务器
   */
  async connect(command: string, args: string[] = []): Promise<void> {
    this.logger.info(`Connecting to ${this.serverName} MCP server...`);
    this.logger.debug(`Command: ${command} ${args.join(' ')}`);

    // 创建stdio transport - 让SDK自己处理进程启动
    this.transport = new StdioClientTransport({
      command,
      args
    });

    // 连接客户端
    await this.client.connect(this.transport);
    this.logger.info(`Connected to ${this.serverName} MCP server`);
  }

  /**
   * 获取可用的工具列表
   */
  async listTools(): Promise<any[]> {
    const response = await this.client.listTools();
    this.logger.debug(`Found ${response.tools.length} tools`);
    return response.tools;
  }

  /**
   * 调用工具
   */
  async callTool(name: string, args: any): Promise<any> {
    this.logger.debug(`Calling tool: ${name}`);
    this.logger.debug(`Args: ${JSON.stringify(args)}`);

    const response = await this.client.callTool({
      name,
      arguments: args
    });

    this.logger.debug(`Tool response: ${JSON.stringify(response).substring(0, 500)}...`);
    return response;
  }

  /**
   * 关闭连接
   */
  async close(): Promise<void> {
    if (this.transport) {
      await this.client.close();
      this.transport = null;
    }

    this.logger.info(`Disconnected from ${this.serverName} MCP server`);
  }
}
