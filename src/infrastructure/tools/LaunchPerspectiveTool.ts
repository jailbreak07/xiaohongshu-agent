import { ToolExecutor, ToolDefinition, Message } from '@core/types';
import { LLMProvider } from '../llm/index.js';
import { PromptLoader } from '../prompts/index.js';
import { Logger } from '../logging/index.js';

/**
 * LaunchPerspective 工具 - 启动视角分析子 Agent
 */
export class LaunchPerspectiveTool implements ToolExecutor {
  private llm: LLMProvider;
  private promptLoader: PromptLoader;
  private availableTools: ToolExecutor[];
  private logger: Logger;
  private llmConfig: { provider: string; model: string };

  constructor(config: {
    llm: LLMProvider;
    promptLoader: PromptLoader;
    availableTools: ToolExecutor[];
    llmConfig: { provider: string; model: string };
  }) {
    this.llm = config.llm;
    this.promptLoader = config.promptLoader;
    this.availableTools = config.availableTools;
    this.llmConfig = config.llmConfig;
    this.logger = new Logger('SubAgent');
  }

  getDefinition(): ToolDefinition {
    return this.promptLoader.loadToolDefinition('launch_perspective.json');
  }

  async execute(input: {
    perspective_name: string;
    description: string;
    query: string;
  }): Promise<string> {
    const subAgentId = Logger.generateRequestId();

    this.logger.info(`Starting sub-agent: ${input.perspective_name} (${subAgentId})`);
    this.logger.debug(`Sub-agent query: ${input.query.substring(0, 100)}...`);

    try {
      // 1. 加载视角 Agent 的 SYSTEM 模板
      const systemTemplate = this.promptLoader.load('perspective_agent_base.md');
      this.logger.debug(`Loaded system template: ${systemTemplate.length} chars`);

      // 2. 替换 {description} 变量
      const systemPrompt = systemTemplate.replace('{description}', input.description);

      // 3. 准备工具定义
      const tools = this.availableTools.map(t => t.getDefinition());

      // 4. 初始化对话历史
      const conversationHistory: Message[] = [
        {
          role: 'user',
          content: input.query
        }
      ];

      // 5. 多轮对话循环（最多 10 轮，防止无限循环）
      const maxRounds = 10;
      let round = 0;
      let finalAnalysis = '';
      let writtenFilePath: string | null = null;

      while (round < maxRounds) {
        round++;
        this.logger.debug(`Sub-agent ${input.perspective_name} - Round ${round}`);

        // 调用 LLM
        const requestId = `${subAgentId}_round${round}`;
        const startTime = Date.now();

        // 记录LLM请求
        this.logger.logLLMRequest({
          requestId,
          provider: this.llmConfig.provider,
          model: this.llmConfig.model,
          systemPrompt,
          messages: conversationHistory,
          tools,
          maxTokens: 4096,
          temperature: 0.7
        });

        const response = await this.llm.chat({
          systemPrompt,
          messages: conversationHistory,
          tools,
          maxTokens: 4096,
          temperature: 0.7,
          timeout: 180000 // 子 Agent 超时 3 分钟
        });

        const durationMs = Date.now() - startTime;

        // 记录LLM响应
        this.logger.logLLMResponse({
          requestId,
          model: this.llmConfig.model,
          content: response.content,
          stopReason: response.stopReason,
          usage: response.usage,
          durationMs
        });

        this.logger.debug(
          `Sub-agent ${input.perspective_name} - Round ${round}: ${response.stopReason}, ${durationMs}ms`
        );

        // 提取文本内容
        const textBlocks = response.content.filter((block) => block.type === 'text');
        if (textBlocks.length > 0) {
          finalAnalysis = textBlocks.map((block: { text: string }) => block.text).join('\n\n');
        }

        // 添加 assistant 响应到历史
        conversationHistory.push({
          role: 'assistant',
          content: response.content
        });

        // 检查停止原因
        if (response.stopReason === 'end_turn') {
          // 对话正常结束
          this.logger.info(`Sub-agent ${input.perspective_name} completed successfully`);
          break;
        } else if (response.stopReason === 'tool_use') {
          // 需要执行工具
          const toolUses = response.content.filter((block) => block.type === 'tool_use');

          if (toolUses.length === 0) {
            this.logger.warn(`Sub-agent ${input.perspective_name} - stopReason is tool_use but no tool calls found`);
            break;
          }

          this.logger.debug(
            `Sub-agent ${input.perspective_name} - Executing ${toolUses.length} tool calls`
          );

          // 执行所有工具调用
          const toolResults: any[] = [];
          for (const toolUse of toolUses as any[]) {
            const toolStartTime = Date.now();

            try {
              // 查找对应的工具
              const tool = this.availableTools.find(t => t.getDefinition().name === toolUse.name);

              let result: string;
              if (tool) {
                result = await tool.execute(toolUse.input);

                // 如果是write工具，记录文件路径
                if (toolUse.name === 'write' && toolUse.input?.filename) {
                  writtenFilePath = toolUse.input.filename;
                  this.logger.debug(`Sub-agent ${input.perspective_name} - Wrote to file: ${writtenFilePath}`);
                }
              } else {
                result = `Error: Unknown tool ${toolUse.name}`;
              }

              const toolDurationMs = Date.now() - toolStartTime;

              this.logger.debug(
                `Sub-agent ${input.perspective_name} - Tool ${toolUse.name} completed in ${toolDurationMs}ms`
              );

              toolResults.push({
                type: 'tool_result',
                tool_use_id: toolUse.id,
                content: result
              });
            } catch (error: any) {
              this.logger.error(
                `Sub-agent ${input.perspective_name} - Tool ${toolUse.name} failed: ${error.message}`
              );

              toolResults.push({
                type: 'tool_result',
                tool_use_id: toolUse.id,
                content: `Error: ${error.message}`
              });
            }
          }

          // 添加工具结果到历史
          conversationHistory.push({
            role: 'user',
            content: toolResults
          });

          // 添加轮数提醒（帮助sub-agent知道当前进度）
          if (round >= 8 && !writtenFilePath) {
            conversationHistory.push({
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: `⚠️ Round ${round}/${maxRounds}: You are approaching the maximum rounds. If you haven't called the 'write' tool yet, please do so in the next 1-2 rounds to ensure your findings are saved.`
                }
              ]
            });
          }

          // 继续下一轮对话
          continue;
        } else if (response.stopReason === 'max_tokens') {
          this.logger.warn(`Sub-agent ${input.perspective_name} - Hit max tokens limit`);
          break;
        } else {
          this.logger.warn(`Sub-agent ${input.perspective_name} - Unknown stop reason: ${response.stopReason}`);
          break;
        }
      }

      if (round >= maxRounds) {
        this.logger.warn(`Sub-agent ${input.perspective_name} - Hit max rounds limit (${maxRounds})`);
      }

      // 返回最终分析结果
      // 优先使用write工具写入的文件内容
      if (writtenFilePath) {
        try {
          const fs = await import('fs');
          const path = await import('path');
          const outputsDir = './outputs';
          const fullPath = path.join(outputsDir, writtenFilePath);

          if (fs.existsSync(fullPath)) {
            const fileContent = fs.readFileSync(fullPath, 'utf-8');
            this.logger.info(`Sub-agent ${input.perspective_name} - Read analysis from file: ${writtenFilePath}`);
            return fileContent;
          } else {
            this.logger.warn(`Sub-agent ${input.perspective_name} - Written file not found: ${fullPath}`);
          }
        } catch (error: any) {
          this.logger.error(`Sub-agent ${input.perspective_name} - Failed to read written file: ${error.message}`);
        }
      }

      if (!finalAnalysis) {
        return `## ${input.perspective_name}\n\nNo analysis generated.`;
      }

      return `## ${input.perspective_name}\n\n${finalAnalysis}`;
    } catch (error: any) {
      this.logger.error(`Sub-agent ${input.perspective_name} failed`, error);
      return `## ${input.perspective_name}\n\nError: ${error.message}`;
    }
  }
}
