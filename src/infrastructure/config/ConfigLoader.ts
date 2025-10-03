import fs from 'fs';
import path from 'path';
import { AppConfig } from '@core/types';

/**
 * 配置加载器
 */
export class ConfigLoader {
  /**
   * 加载配置文件
   */
  static load(env: string = 'development'): AppConfig {
    const configPath = path.join(process.cwd(), 'config', `${env}.json`);

    if (!fs.existsSync(configPath)) {
      throw new Error(`Config file not found: ${configPath}`);
    }

    const configText = fs.readFileSync(configPath, 'utf-8');

    // 替换环境变量占位符
    const configWithEnv = configText.replace(/\$\{(\w+)\}/g, (_, key) => {
      const value = process.env[key];
      if (!value) {
        console.warn(`Warning: Environment variable ${key} is not set`);
        return '';
      }
      return value;
    });

    const config = JSON.parse(configWithEnv);

    return config as AppConfig;
  }
}
