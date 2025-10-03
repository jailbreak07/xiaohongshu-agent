import 'dotenv/config';
import { ConfigLoader } from './infrastructure/config/index.js';
import { AnthropicProvider, OpenRouterProvider, LLMProvider } from './infrastructure/llm/index.js';
import { PromptLoader } from './infrastructure/prompts/index.js';
import { WriteTool, MCPToolAdapter } from './infrastructure/tools/index.js';
import { MCPClient } from './infrastructure/mcp/index.js';
import { CliInterface } from './interfaces/cli/index.js';
import { ToolExecutor } from '@core/types';
import { Logger, LogLevel } from './infrastructure/logging/index.js';

// 设置日志级别（从环境变量读取，默认 INFO）
const logLevelMap: Record<string, LogLevel> = {
  DEBUG: LogLevel.DEBUG,
  INFO: LogLevel.INFO,
  WARN: LogLevel.WARN,
  ERROR: LogLevel.ERROR
};
Logger.setLevel(logLevelMap[process.env.LOG_LEVEL || 'INFO'] || LogLevel.INFO);

const logger = new Logger('Main');

async function main() {
  logger.info('Starting Xiaohongshu Agent...');

  // 1. 加载配置
  const config = ConfigLoader.load(process.env.NODE_ENV || 'development');
  logger.info(`Loaded config for environment: ${process.env.NODE_ENV || 'development'}`);
  logger.debug(`Config: ${JSON.stringify(config, null, 2)}`);

  // 2. 创建依赖 - 根据配置选择 LLM Provider
  let llm: LLMProvider;

  if (config.llm.provider === 'openrouter') {
    logger.info(`Using OpenRouter with model: ${config.llm.model}`);
    llm = new OpenRouterProvider({
      apiKey: config.llm.apiKey,
      model: config.llm.model,
      maxTokens: config.llm.maxTokens,
      temperature: config.llm.temperature,
      siteUrl: config.llm.siteUrl,
      siteName: config.llm.siteName
    });
  } else if (config.llm.provider === 'anthropic') {
    logger.info(`Using Anthropic with model: ${config.llm.model}`);
    llm = new AnthropicProvider({
      apiKey: config.llm.apiKey,
      model: config.llm.model,
      maxTokens: config.llm.maxTokens,
      temperature: config.llm.temperature
    });
  } else {
    throw new Error(`Unsupported LLM provider: ${config.llm.provider}`);
  }

  const promptLoader = new PromptLoader(config.prompts.dir);

  // 连接到Playwright MCP服务器
  logger.info('Connecting to Playwright MCP server...');
  const playwrightMCP = new MCPClient('playwright');

  // 构建Playwright MCP启动参数
  const playwrightArgs = ['@playwright/mcp@latest'];

  // 如果配置了storage-state，添加参数以保持登录状态
  if (config.tools.playwright.storageStatePath) {
    const storageStatePath = config.tools.playwright.storageStatePath;
    logger.info(`Using storage-state from: ${storageStatePath}`);
    playwrightArgs.push('--storage-state', storageStatePath);
  }

  await playwrightMCP.connect('npx', playwrightArgs);

  // 获取所有MCP工具
  const mcpTools = await playwrightMCP.listTools();
  logger.info(`Found ${mcpTools.length} MCP tools`);

  // 创建基础工具
  const writeTool = new WriteTool({ outputDir: config.tools.write.outputDir });
  const tools: ToolExecutor[] = [writeTool];

  // 将MCP工具包装为ToolExecutor
  for (const mcpTool of mcpTools) {
    const adapter = new MCPToolAdapter(playwrightMCP, mcpTool.name, mcpTool);
    tools.push(adapter);
    logger.debug(`Registered MCP tool: ${mcpTool.name}`);
  }

  // LaunchPerspectiveTool 需要传入 write 工具和所有可用工具
  const { LaunchPerspectiveTool } = await import('./infrastructure/tools/index.js');

  // 找到browser_snapshot和browser_navigate工具(sub-agent需要用)
  const browserTools = tools.filter(t =>
    t.getDefinition().name.startsWith('browser_') ||
    t.getDefinition().name === 'write'
  );

  const launchPerspectiveTool = new LaunchPerspectiveTool({
    llm,
    promptLoader,
    availableTools: browserTools,
    llmConfig: {
      provider: config.llm.provider,
      model: config.llm.model
    }
  });
  tools.push(launchPerspectiveTool);

  logger.info(`Registered ${tools.length} tools: ${tools.map((t) => t.getDefinition().name).join(', ')}`);

  const ui = new CliInterface();

  // 3. 加载主 Agent 系统 prompt
  const systemPrompt = promptLoader.load('main_agent_system.md');
  logger.debug(`Loaded system prompt (${systemPrompt.length} chars)`);

  // 4. 启动 UI
  await ui.start();

  //  5. 主循环
  const conversationHistory: any[] = [];

  while (true) {
    try {
      // 获取用户输入
      const userInput = await ui.getUserInput();

      if (userInput.message.toLowerCase() === 'exit') {
        break;
      }

      // 添加到历史
      conversationHistory.push({
        role: 'user',
        content: userInput.message
      });

      logger.debug(`User message added to history (total messages: ${conversationHistory.length})`);

      // 调用 LLM (多轮对话循环)
      ui.showProgress('正在思考...');

      const requestStartTime = Date.now();
      const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
      logger.logLLMRequest({
        requestId,
        provider: config.llm.provider,
        model: config.llm.model,
        systemPrompt,
        messages: conversationHistory,
        tools: tools.map((t) => t.getDefinition()),
        maxTokens: config.llm.maxTokens,
        temperature: config.llm.temperature
      });

      let currentResponse = await llm.chat({
        systemPrompt,
        messages: conversationHistory,
        tools: tools.map((t) => t.getDefinition()),
        maxTokens: config.llm.maxTokens,
        temperature: config.llm.temperature,
        timeout: 120000
      });

      const requestDurationMs = Date.now() - requestStartTime;
      logger.logLLMResponse({
        requestId,
        model: config.llm.model,
        content: currentResponse.content,
        stopReason: currentResponse.stopReason,
        usage: currentResponse.usage,
        durationMs: requestDurationMs
      });

      // 多轮对话循环:处理工具调用
      let maxRounds = 20; // 最多20轮,防止无限循环
      let round = 0;

      while (round < maxRounds) {
        round++;

        // 显示文本响应
        const textContent = currentResponse.content
          .filter((block) => block.type === 'text')
          .map((block: any) => block.text)
          .join('\n\n');

        if (textContent) {
          ui.showOutput({
            type: 'text',
            message: textContent
          });
        }

        // 添加响应到历史
        conversationHistory.push({
          role: 'assistant',
          content: currentResponse.content
        });

        // 检查是否有工具调用
        const toolUses = currentResponse.content.filter((block) => block.type === 'tool_use');

        if (toolUses.length === 0) {
          // 没有工具调用,对话结束
          break;
        }

        // 执行工具
        logger.info(`Round ${round}: Executing ${toolUses.length} tool calls`);
        ui.showProgress(`执行 ${toolUses.length} 个工具调用...`);

        const toolResults = await Promise.all(
          toolUses.map(async (toolUse: any) => {
            const tool = tools.find((t) => t.getDefinition().name === toolUse.name);

            if (!tool) {
              logger.logToolCall({
                requestId: `round${round}`,
                toolName: toolUse.name,
                input: toolUse.input,
                error: 'Tool not found'
              });
              return {
                type: 'tool_result',
                tool_use_id: toolUse.id,
                content: `Error: Tool ${toolUse.name} not found`
              };
            }

            try {
              const toolStartTime = Date.now();
              const result = await tool.execute(toolUse.input);
              const toolDurationMs = Date.now() - toolStartTime;

              logger.logToolCall({
                requestId: `round${round}`,
                toolName: toolUse.name,
                input: toolUse.input,
                result,
                durationMs: toolDurationMs
              });

              return {
                type: 'tool_result',
                tool_use_id: toolUse.id,
                content: result
              };
            } catch (error: any) {
              logger.logToolCall({
                requestId: `round${round}`,
                toolName: toolUse.name,
                input: toolUse.input,
                error: error.message
              });

              return {
                type: 'tool_result',
                tool_use_id: toolUse.id,
                content: `Error: ${error.message}`
              };
            }
          })
        );

        // 添加工具结果到历史
        conversationHistory.push({
          role: 'user',
          content: toolResults
        });

        // 继续下一轮LLM调用
        ui.showProgress('正在处理结果...');

        const roundRequestStartTime = Date.now();
        const roundRequestId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
        logger.logLLMRequest({
          requestId: roundRequestId,
          provider: config.llm.provider,
          model: config.llm.model,
          systemPrompt,
          messages: conversationHistory,
          tools: tools.map((t) => t.getDefinition()),
          maxTokens: config.llm.maxTokens,
          temperature: config.llm.temperature
        });

        currentResponse = await llm.chat({
          systemPrompt,
          messages: conversationHistory,
          tools: tools.map((t) => t.getDefinition()),
          maxTokens: config.llm.maxTokens,
          temperature: config.llm.temperature,
          timeout: 120000
        });

        const roundRequestDurationMs = Date.now() - roundRequestStartTime;
        logger.logLLMResponse({
          requestId: roundRequestId,
          model: config.llm.model,
          content: currentResponse.content,
          stopReason: currentResponse.stopReason,
          usage: currentResponse.usage,
          durationMs: roundRequestDurationMs
        });
      }

      if (round >= maxRounds) {
        logger.warn(`Hit max rounds limit (${maxRounds})`);
      }
    } catch (error: any) {
      ui.showOutput({
        type: 'error',
        message: error.message
      });
    }
  }

  // 6. 关闭MCP连接
  await playwrightMCP.close();

  // 7. 关闭 UI
  ui.close();
}

main().catch(console.error);
