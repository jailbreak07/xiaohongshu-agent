/**
 * LLM Provider 类型
 */
export type LLMProviderType = 'anthropic' | 'openai' | 'openrouter';

/**
 * LLM 配置
 */
export interface LLMConfig {
  provider: LLMProviderType;
  model: string;
  apiKey: string;
  maxTokens?: number;
  temperature?: number;
  // OpenRouter 特有配置
  siteUrl?: string;
  siteName?: string;
}

/**
 * 工具配置
 */
export interface ToolsConfig {
  playwright: {
    storageStatePath?: string; // Playwright storage-state文件路径，用于保持登录状态（Cookie认证）
  };
  write: {
    enabled: boolean;
    outputDir: string;
  };
}

/**
 * UI 类型
 */
export type UIType = 'cli' | 'web';

/**
 * UI 配置
 */
export interface UIConfig {
  type: UIType;
  port?: number;
}

/**
 * Prompts 配置
 */
export interface PromptsConfig {
  dir: string;
}

/**
 * 应用配置
 */
export interface AppConfig {
  llm: LLMConfig;
  tools: ToolsConfig;
  ui: UIConfig;
  prompts: PromptsConfig;
}
