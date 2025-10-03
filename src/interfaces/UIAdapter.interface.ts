/**
 * 用户输入
 */
export interface UserInput {
  message: string;
  timestamp: Date;
}

/**
 * Agent 输出类型
 */
export type AgentOutputType = 'text' | 'thinking' | 'result' | 'error';

/**
 * Agent 输出
 */
export interface AgentOutput {
  message: string;
  type: AgentOutputType;
  metadata?: Record<string, any>;
}

/**
 * UI Adapter 接口
 */
export interface UIAdapter {
  /**
   * 获取用户输入
   */
  getUserInput(prompt?: string): Promise<UserInput>;

  /**
   * 展示 Agent 输出
   */
  showOutput(output: AgentOutput): void;

  /**
   * 展示进度
   */
  showProgress?(message: string): void;

  /**
   * 启动 UI
   */
  start(): Promise<void>;

  /**
   * 关闭 UI
   */
  close(): void;
}
