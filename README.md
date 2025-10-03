# 小红书多Agent研究与写作系统

> 基于MCP架构的智能小红书内容研究与创作工具

一个通过多Agent协作进行小红书账号研究和内容创作的系统。核心特点：**真实数据驱动**、**并行研究执行**、**平台原生文风**。

## 📋 项目背景

**作业题目**：创建一个用于小红书研究与写作的多Agent系统

**核心功能**：
- 研究账号为什么短期爆火
- 寻找对标账号并模仿选题思路、写作风格进行产出

**技术要求**：
- ✅ 体现多Agent架构思维
- ✅ 展示context engineering能力
- ✅ 系统能正常工作，产出质量高

## 🎯 核心设计理念

### "Less Structure, More Intelligence"

不依赖固定模板，而是通过真实数据驱动内容创作：

1. **数据优先**：Sub-agent收集70%原始数据 + 30%分析，避免过度归纳
2. **证据先于结论**：所有洞察必须基于实际scraping的数据
3. **平台原生文风**：学习成功案例的实际表达方式，而非套用"小红书体"模板

## 🏗️ 系统架构

### 技术栈

- **TypeScript** - 类型安全的开发体验
- **MCP (Model Context Protocol)** - Microsoft的工具服务器协议
- **Playwright MCP Server** - 21个专业浏览器自动化工具
- **OpenRouter/Anthropic** - 支持多种LLM（GLM-4.6, Claude等）
- **Vitest** - 单元测试

### 核心组件

```
xiaohongshu-agent/
├── src/
│   ├── core/types/              # 核心类型定义
│   ├── infrastructure/
│   │   ├── llm/                 # LLM抽象层 (Anthropic, OpenRouter)
│   │   ├── mcp/                 # MCP客户端
│   │   ├── tools/               # 工具实现
│   │   │   ├── MCPToolAdapter.ts         # MCP工具包装器
│   │   │   ├── LaunchPerspectiveTool.ts  # Sub-agent启动器
│   │   │   └── WriteTool.ts              # 文件写入工具
│   │   ├── prompts/             # Prompt模板加载器
│   │   ├── config/              # 配置加载器
│   │   └── logging/             # 结构化日志
│   └── interfaces/cli/          # CLI交互界面
│
├── prompts/                     # Prompt工程
│   ├── main_agent_system.md     # 主Agent系统提示
│   ├── perspective_agent_base.md # 研究Agent模板
│   └── tools/launch_perspective.json
│
├── config/                      # 环境配置
│   ├── development.json         # Anthropic Claude
│   └── openrouter.json          # OpenRouter (多模型)
│
├── logs/                        # 详细日志 (请求/响应/工具调用)
└── outputs/                     # 生成的内容
```

### 多Agent工作流

```
用户输入
    ↓
主Agent (需求clarification + 研究规划)
    ↓
并行启动多个研究Agent
    ├── Agent 1: 账号内容策略分析 (on-platform)
    ├── Agent 2: 对标账号对比研究 (on-platform)
    └── Agent 3: 技术/行业热点分析 (off-platform)
    ↓
    ↓ (并行执行，75-134秒)
    ↓
主Agent综合分析 → 生成小红书文章
```

## ✨ 核心特性

### 1. 并行研究执行

- **设计目标**：同时启动所有研究Agent，最大化效率
- **实现方式**：Main agent在单次response中调用多个`launch_perspective_agent`
- **效果对比**：
  - 并行：~134秒（取最长agent）
  - 顺序：~290秒（累加）
  - **效率提升：2.2倍**

### 2. 数据驱动的内容创作

**Sub-agent输出要求**：
- ✅ 70%原始数据：完整复制原文，不summarize
- ✅ 30%简要分析：仅在发现明显pattern时
- ✅ 强制格式：Part 1 (Raw Data) + Part 2 (Analysis, optional)

**Main agent最终产出**：
- ✅ 可直接发布的小红书文章
- ✅ 标题 = 文件名（吸引力强，15-25字符）
- ✅ 第一人称对话式，500-800字
- ✅ 基于研究发现的真实数据

### 3. Context Engineering

#### 时间感知
```markdown
<context>
**Today's date**: 2025-10-03
**Your knowledge cutoff**: January 2025

Important: You may not have information about events after your cutoff.
Use web research for unfamiliar items.
</context>
```

#### 错误处理协议
- Sub-agent遇到阻碍时明确报告，不默默替换目标
- 目标不存在 → 报告并建议clarify
- 访问受限 → 说明尝试过的方法
- 数据不足 → 解释原因

#### 轮数管理
- Sub-agent限制10轮工具调用
- Round 8+自动注入警告：提醒尽快调用write工具
- 防止数据收集未完成就被强制结束

### 4. MCP工具集成

**21个Playwright工具**：
- `browser_navigate` - 导航到URL
- `browser_snapshot` - 捕获页面快照（优选）
- `browser_click`, `browser_type` - 页面交互
- `browser_evaluate` - 执行JavaScript
- 更多工具：截图、表单填写、拖拽、等待等

**自定义工具**：
- `launch_perspective_agent` - 启动研究子Agent
- `write` - 保存markdown文件

## 🚀 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

#### 使用Anthropic Claude

```bash
cp .env.example .env
# 编辑.env
NODE_ENV=development
ANTHROPIC_API_KEY=your_api_key
```

#### 使用OpenRouter（支持多模型）

```bash
# 编辑.env
NODE_ENV=openrouter
OPENROUTER_API_KEY=your_api_key
SITE_URL=https://your-site.com  # 可选
SITE_NAME=Your Site Name         # 可选
```

#### (可选) 小红书Cookie认证

用于访问需要登录的内容：

```bash
# 添加到.env
XHS_AUTH_PATH=./xiaohongshu-auth.json
```

详见 [docs/XIAOHONGSHU_AUTH.md](docs/XIAOHONGSHU_AUTH.md)

### 3. 运行

```bash
npm run dev
```

### 4. 测试

```bash
npm test           # 运行测试
npm run test:ui    # UI模式
```

## 💡 解决的关键问题

### 1. 模型选型

**问题**：GLM-4.6容易写成刻板"小红书体"，文笔不自然

**尝试**：
- ❌ GLM-4.6：过度使用emoji和感叹号
- ✅ Claude Sonnet：更自然的表达
- ⚠️ **仍需优化**：国产模型对"小红书"三个字有强烈的风格联想

### 2. 小红书反爬

**问题**：未登录状态下很多内容访问受限

**解决**：
- 使用Playwright的storage state保存登录cookie
- 通过`storageStatePath`配置持久化认证状态
- 参考：[XIAOHONGSHU_AUTH.md](docs/XIAOHONGSHU_AUTH.md)

### 3. 幻觉问题

**问题**：Sub-agent容易编造数据或过度推断

**解决方案**：
1. **角色定位调整**：Sub-agent专注数据收集，Main agent负责综合分析
2. **时间标注**：注入当前日期和knowledge cutoff，鼓励搜索而非猜测
3. **强制格式**：70% raw data + 30% analysis的硬性要求
4. **错误报告**：遇到未知内容明确报告，禁止"帮忙修正"

**未来改进方向**：
- 考虑拆分为"数据收集Agent"和"分析Agent"两个角色
- 当前仍有幻觉问题，需持续优化

### 4. 并行执行

**问题**：最初Main agent顺序启动sub-agents，耗时长

**解决**：
- Prompt中强制要求："MANDATORY: Launch ALL agents in ONE response"
- 提供正确/错误示例对比
- 说明效率收益：2x faster

### 5. 数据完整性

**问题**：Sub-agent在第10轮还在收集数据，导致write输出不完整

**解决**：
- Prompt明确：10轮上限，round 8-9必须write
- 代码注入：round 8+自动警告提醒
- 规划指导：收集3-5例后立即write

## 🔄 遗留问题与未来方向

### 1. 数据来源优化

**当前状态**：仅使用cookies + Playwright scraping
- ❌ 信噪比低：HTML解析不稳定
- ❌ 依赖反爬：Cookie可能失效

**未来方向**：
- 集成专业数据平台API（新榜、千瓜数据）
- 使用更结构化的数据源
- 构建数据缓存层

### 2. 文风优化（重要）

**问题严重度**：⚠️ 高

**现象**：国产模型看到"小红书"就启动刻板印象
- 过度emoji：🔥✨💕
- 固定句式："姐妹们！"、"绝了！"、"必须收藏！"

**已尝试**：
- Prompt强调"匹配研究发现的实际风格"
- 切换到K2模型（比GLM-4.6好一些）

**未来方向**：
- Few-shot learning：提供真实案例作为范本
- 考虑使用Claude等国际模型
- 后处理：检测并移除过度修饰

### 3. Agent角色细分

**当前**：单个Sub-agent做数据收集+分析

**问题**：容易在分析阶段引入幻觉

**建议优化**：
```
当前: Research Agent (收集+分析)
      ↓
优化: Data Collection Agent (纯收集)
      → Analysis Agent (基于收集的数据分析)
      → 更清晰的职责边界
```

## 📊 示例运行结果

详见 `logs/` 和 `outputs/` 目录：

- **Session Log**: 完整的对话流程和工具调用
- **LLM Logs**: 每次请求/响应的详细记录
- **Tool Logs**: 工具执行的输入输出
- **Final Output**: 生成的小红书文章

## 🧪 测试覆盖

```bash
npm test
```

- ✅ ConfigLoader - 环境配置加载
- ✅ MCPToolAdapter - MCP工具包装
- 📝 More tests to be added

## 📚 文档

- [Xiaohongshu认证配置](docs/XIAOHONGSHU_AUTH.md)
- [根本原因分析报告](ROOT_CAUSE_ANALYSIS.md) - 问题溯源与修复方案

## 🎓 核心学习点

### 1. Context Engineering
- **时间上下文注入**：让模型知道自己的知识边界
- **强制格式控制**：用MUST、MANDATORY打破LLM默认习惯
- **错误处理协议**：明确规定遇到问题如何报告

### 2. 多Agent协作
- **并行执行设计**：一次性启动vs顺序启动
- **角色边界清晰**：数据收集 vs 分析综合
- **状态管理**：轮数限制、进度提醒

### 3. Prompt工程
- **70/30原则**：数据采集为主，分析为辅
- **证据先于结论**：强制提供原始内容
- **禁止行为列表**：明确告诉模型不要做什么

## 🤝 贡献

Issues和PRs欢迎！

## 📄 许可证

MIT

---

**思考总结**：
- ✅ 多Agent架构可以有效提升研究效率
- ✅ Context engineering是控制LLM行为的关键
- ⚠️ 数据质量 > 分析质量：garbage in, garbage out
- ⚠️ 模型对特定领域的刻板印象需要专门对抗
