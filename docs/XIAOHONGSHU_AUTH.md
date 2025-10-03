# 小红书认证配置指南

本文档说明如何配置小红书登录状态，以便系统可以访问需要登录的小红书内容。

## 方案：使用 Playwright Storage State

Playwright 提供了 `storage-state` 功能，可以保存和恢复浏览器的登录状态（包括 cookies 和 localStorage）。

## 配置步骤

### 1. 获取小红书 Cookies

#### 方法一：使用浏览器开发者工具（推荐）

1. 打开 Chrome/Edge 浏览器，访问 [小红书网页版](https://www.xiaohongshu.com)
2. 登录你的小红书账号
3. 按 F12 打开开发者工具
4. 切换到 "Application" 或 "应用" 标签
5. 在左侧找到 "Cookies" → "https://www.xiaohongshu.com"
6. 找到以下重要的 Cookie（根据截图中的信息）：
   - `web_session`
   - `a1`
   - `webId`
   - 其他相关 cookies

7. 记录下这些 Cookie 的值

#### 方法二：使用 Playwright 导出（自动化）

创建一个临时脚本来导出登录状态：

```javascript
// export-auth.js
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  // 访问小红书并等待用户手动登录
  await page.goto('https://www.xiaohongshu.com');
  console.log('请在浏览器中登录小红书，登录完成后按回车...');
  await page.pause(); // 暂停等待手动登录

  // 保存登录状态
  await context.storageState({ path: 'xiaohongshu-auth.json' });
  console.log('登录状态已保存到 xiaohongshu-auth.json');

  await browser.close();
})();
```

运行脚本：
```bash
node export-auth.js
```

### 2. 创建 Storage State 文件

根据模板文件 `xiaohongshu-auth.json.example`，创建你自己的认证文件：

```bash
cp xiaohongshu-auth.json.example xiaohongshu-auth.json
```

编辑 `xiaohongshu-auth.json`，填入从浏览器获取的实际 Cookie 值：

```json
{
  "cookies": [
    {
      "name": "web_session",
      "value": "实际的session值",
      "domain": ".xiaohongshu.com",
      "path": "/",
      "expires": 1735689600,
      "httpOnly": true,
      "secure": true,
      "sameSite": "Lax"
    },
    {
      "name": "a1",
      "value": "实际的a1值",
      "domain": ".xiaohongshu.com",
      "path": "/",
      "expires": 1735689600,
      "httpOnly": false,
      "secure": true,
      "sameSite": "Lax"
    },
    {
      "name": "webId",
      "value": "实际的webId值",
      "domain": ".xiaohongshu.com",
      "path": "/",
      "expires": 1735689600,
      "httpOnly": false,
      "secure": false,
      "sameSite": "Lax"
    }
  ],
  "origins": []
}
```

**注意**：
- `expires` 字段是 Unix 时间戳（秒），可以从浏览器中的 Cookie 信息获取
- 如果浏览器显示的是日期格式，可以使用 [EpochConverter](https://www.epochconverter.com/) 转换

### 3. 配置环境变量

在项目根目录创建 `.env` 文件（如果还没有），添加：

```bash
# 小红书认证文件路径（绝对路径或相对于项目根目录的路径）
XHS_AUTH_PATH=./xiaohongshu-auth.json

# 其他配置...
ANTHROPIC_API_KEY=your_anthropic_key
OPENROUTER_API_KEY=your_openrouter_key
```

**或者**直接在配置文件中使用绝对路径：

编辑 `config/openrouter.json` 或 `config/development.json`：

```json
{
  "tools": {
    "playwright": {
      "enabled": true,
      "useMock": false,
      "storageStatePath": "/absolute/path/to/xiaohongshu-auth.json"
    }
  }
}
```

### 4. 验证配置

启动系统：

```bash
npm run dev
```

如果配置正确，你应该看到日志：

```
ℹ️  [INFO] [Main] Using storage-state from: ./xiaohongshu-auth.json
```

## 常见问题

### Q1: Cookies 过期了怎么办？

小红书的 Cookies 有有效期限制。当 Cookies 过期时，你需要：

1. 重新在浏览器登录小红书
2. 重新导出 Cookies
3. 更新 `xiaohongshu-auth.json` 文件

### Q2: 是否需要所有 Cookies？

核心 Cookies 是：
- `web_session` - 会话标识
- `a1` - 用户标识
- `webId` - 设备标识

其他 Cookies 如 `abRequestId`、`gid` 等可以根据实际需求添加。

### Q3: 登录状态失效怎么办？

如果系统仍然无法访问需要登录的内容：

1. 检查 Cookie 是否过期
2. 检查 Cookie 的 `domain` 和 `path` 是否正确
3. 尝试在无痕模式下手动导入 Cookies 测试是否有效
4. 考虑添加更多的 Cookies（如 `xsecappid`、`gid` 等）

### Q4: 安全性考虑

⚠️ **重要安全提示**：

- `xiaohongshu-auth.json` 包含敏感的登录信息，**不要提交到 Git**
- 已经在 `.gitignore` 中排除了此文件
- 不要分享你的认证文件给他人
- 定期更新 Cookies 以保持安全性

## 参考资料

- [Playwright Authentication 文档](https://playwright.dev/docs/auth)
- [Playwright Storage State API](https://playwright.dev/docs/api/class-browsercontext#browser-context-storage-state)
- [小红书内容平台](https://creator.xiaohongshu.com/)

## 故障排查日志

如果遇到问题，设置日志级别为 DEBUG：

```bash
LOG_LEVEL=DEBUG npm run dev
```

查看详细的工具调用和返回信息。
