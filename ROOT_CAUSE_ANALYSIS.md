# 根本原因分析报告

## 用户反馈的问题

1. ❌ **有的时候会出现需要用户手动提醒进行下一轮的情况**
2. ❌ **子agent的输出里没有对于历史内容的高质量引用，而是一堆非常糟糕的分析。我们要求70%的都是搬运提取原始内容**
3. ❌ **主agent的产出物居然不是小红书的文章**
4. ❌ **要求调研的4.5 sonnet的内容，最后调研的居然是3.5 sonnet**

---

## 问题溯源分析

### 问题1：用户需手动提醒进行下一轮

**表现**：主agent在完成任务后直接`end_turn`，认为工作已完成

**根本原因**：
- 主agent误判任务完成标准
- 用户原始需求："写篇小红书讲讲sonnet4.5"
- 主agent实际交付：研究报告 + 技术分析文章
- **主agent认为交付了"可发布的小红书内容"，但实际上交付的是研究报告**

**日志证据**：
```
File: llm-response-req_1759471112488_znnmz150u8.json
Response: "现在你可以直接发布那篇Claude技术分析，它完全符合成功AI博主的内容模式！"
stopReason: "end_turn"
```

**此问题不严重** - 主agent确实完成了它认为的任务，只是对"小红书文章"的理解有偏差（见问题3）

---

### 问题2：子agent输出质量差 - 80%分析，20%原始内容

**表现**：子agent输出充满结构化分析，缺少完整原始帖子内容

**Prompt要求**：
```markdown
## What to Deliver
Collect 3-5 complete, concrete examples... The core of your deliverable is the **raw information** itself

## Output Format
1. **Complete original content** (do not summarize, paraphrase, or restructure)
2. **Key metrics**
3. **Source link**

## What NOT to Do
- ❌ Do NOT force structured summaries
- ❌ Do NOT create "Executive Summary" / "Key Findings" sections
```

**实际输出**（`ai_dance_content_strategy_analysis.md`）：
```markdown
## 1. 选题规律和热点追踪方式
### 1.1 选题分类特征
**技术前沿追踪类**
- DeepSeek R1论文登上Nature封面
- 智谱GLM4.6节前发布
...

### 1.2 热点追踪策略
**实时性追踪**: 能够快速响应AI行业的最新动态...
**深度挖掘**: 不仅是表面新闻，更注重深层次的技术分析...
```

**问题分析**：
- ✅ 有部分原始数据（博主基本信息、标题列表）
- ❌ 但80%的内容是**结构化分析**（选题规律、热点策略、内容公式）
- ❌ **缺少完整的原始帖子内容**（包括正文、完整评论）

**根本原因**：
1. **Prompt与LLM习惯冲突**：LLM天然倾向于总结归纳，而Prompt要求"只搬运不分析"
2. **缺少强制约束**：Prompt没有强制要求输出格式（如必须包含### Example 1, ### Example 2）
3. **质量评估缺失**：没有在system prompt中加入self-check机制

**建议修复**：
```markdown
## MANDATORY Output Format (严格遵循)

你的输出**必须**包含以下部分，缺一不可：

### Part 1: Raw Examples (占70%篇幅)

#### Example 1: [完整标题]
**Original Content (必须完整复制，不得改写)**:
[粘贴完整原文，每一个字都不能省略]

**Metrics**:
- 点赞：X
- 评论：X
- 发布日期：X

**Source**: [URL]

[重复3-5次]

### Part 2: Brief Observation (占30%篇幅，可选)
仅当你发现**明显且重要的pattern**时才写此部分。1-2段即可。

## Self-Check (输出前必须检查)
- [ ] 我提供了3-5个完整的原始内容吗？
- [ ] 每个原始内容都是完整复制，没有改写或省略吗？
- [ ] Part 1的篇幅是否占到70%以上？
- [ ] 如果我删除Part 2，剩下的数据本身是否依然有价值？
```

---

### 问题3：主agent产出不是小红书文章

**用户需求**：
> "我想研究几个头部大模型博主，然后**写篇小红书讲讲sonnet4.5**"

**主agent实际交付**：
1. `ai_dance_content_strategy_analysis.md` - AI Dance博主分析报告
2. `xiaohongshu_ai_blogger_research_summary.md` - 头部博主研究总结
3. `claude_sonnet_4.5_technical_analysis.md` - Claude技术分析文章

**问题分析**：
- File #1和#2：明显是**研究报告**，不是可发布的小红书内容
- File #3：虽然是技术文章，但**风格过于正式、学术化**，不符合小红书平台调性

**对比成功博主风格**（从研究报告中提取的AI Dance风格）：
```markdown
# AI Dance的实际标题风格
- "🤣，笑死我了"
- "大家避雷这个AI产品！！让我太愤怒了！"
- "我们可能都低估了马斯克xAI在下的这盘棋"

# 主agent生成的标题
- "Claude 3.5 Sonnet技术深度解析：代码能力翻倍的AI新标杆"
```

**根本原因**：
1. **Main Agent Prompt缺少明确的"最终交付物"定义**
   - Stage 4只说"Create and deliver: Use the write tool to create the final content"
   - 没有明确说"必须是可以直接发布到小红书的文章，标题要有吸引力，内容要符合平台调性"

2. **内容创作哲学与实际执行脱节**
   - Prompt中有`<content_creation_philosophy>`，但只是理念，没有转化为**可执行的创作checklist**

**建议修复**：
```markdown
### Stage 4: Synthesis and Content Creation

**Final Deliverable Requirements (最终交付物标准)**:

你的最终输出必须是一篇**可直接发布到小红书的文章**，必须满足：

1. **Title (标题)**:
   - 参考研究中发现的高互动标题风格
   - 可使用适量emoji增强吸引力
   - 长度控制在20字以内
   - 必须引发好奇或提供明确价值

2. **Content (正文)**:
   - 开篇直击痛点或引发共鸣
   - 每段3-5行，避免大段文字
   - 使用小红书常见的表达方式（如：绝了！太香了！强烈推荐！）
   - 必须包含从研究中发现的**真实数据**作为支撑

3. **Hashtags (话题标签)**:
   - 从研究中发现的高频标签中选择
   - 3-5个相关话题标签

4. **Pre-publish Check**:
   - [ ] 读起来像小红书用户写的，而不是技术文档？
   - [ ] 标题能吸引目标用户点击吗？
   - [ ] 内容基于真实研究数据，不是凭空想象？
   - [ ] 长度适合手机阅读（500-800字）？

**BAD Example (避免这样)**:
```
# Claude 3.5 Sonnet技术深度解析：代码能力翻倍的AI新标杆

## 🚀 核心技术突破
### 智能等级跃升
Claude 3.5 Sonnet在多项基准测试中实现了...
```

**GOOD Example (参考这样)**:
```
用了3天Claude 3.5，我发现了AI编程的天花板💻

之前一直用GPT-4写代码，直到遇到Claude 3.5...

真实测试数据：
✅ 复杂算法实现成功率64%（GPT-4只有45%）
✅ 运行速度快2倍，成本却便宜一半
✅ 200K上下文，再长的项目都能理解

最震撼的是它的代码审查能力...
[继续以第一人称、对话式风格展开]

#Claude #AI编程 #开发者工具
```
```

---

### 问题4：研究了3.5 Sonnet而非4.5 Sonnet

**用户原始需求**：
> "写篇小红书讲讲**sonnet4.5**"

**主agent规划**（给sub-agent的query）：
> "请深入研究**Claude Sonnet 4.5**的技术特点和行业影响..."

**sub-agent实际研究**：
- Navigate到：`https://www.anthropic.com/news/claude-3-5-sonnet`
- 研究了**Claude 3.5 Sonnet**
- 输出文件名：`claude_sonnet_4.5_technical_analysis.md`（保留了4.5）
- 文件内容第一行：`# Claude **3.5 Sonnet**技术深度解析`（实际是3.5）

**日志证据**：
```
File: llm-response-req_1759470766234_h5wa923x1_round1.json
Tool Call: browser_navigate
URL: "https://www.anthropic.com/news/claude-3-5-sonnet"
```

**问题分析链**：

1. **用户可能打错了**："sonnet4.5"可能是指"sonnet 3.5"或"sonnet 4 (future)"
2. **主agent没有clarify**：直接把"sonnet4.5"理解为"Claude Sonnet 4.5"
3. **sub-agent知道4.5不存在**：所以自作主张navigate到3.5的官网
4. **但sub-agent没有反馈这个问题**：没有告诉主agent"4.5不存在，我研究了3.5"
5. **主agent也没发现**：收到sub-agent的3.5研究后，认为就是4.5，继续使用
6. **最终产出混乱**：文件名是4.5，内容是3.5

**根本原因**：
1. **Main Agent缺少clarification机制**：
   - Prompt要求"When requirements are unclear, clarify by asking questions"
   - 但没有强制检查"这个模型版本存在吗？"

2. **Sub-agent缺少error reporting机制**：
   - 当sub-agent发现无法完成任务（如：4.5不存在），应该明确告知主agent
   - 而不是默默地"帮忙修正"成3.5

**建议修复**：

**For Main Agent**:
```markdown
### Stage 1: Requirement Clarification

**Critical Validation Steps (关键验证步骤)**:

在开始研究前，必须验证：

1. **目标存在性检查**：
   - 提到的账号/产品/模型是否真实存在？
   - 如有疑问，先用browser工具快速验证
   - 示例：用户提到"sonnet4.5" → 先搜索确认版本号是否正确

2. **Ambiguity Resolution (歧义消除)**：
   当遇到以下情况，必须向用户确认：
   - 版本号不确定（如：4.5 vs 3.5）
   - 账号名模糊（多个相似账号）
   - 目标描述不清（"头部博主"有很多个）

**示例对话**：
User: "写篇小红书讲讲sonnet4.5"
Agent: "我注意到你提到'sonnet4.5'。目前Claude的最新版本是Sonnet 3.5（2024年10月发布）。你是想了解：
1. Claude Sonnet 3.5（最新版本）
2. 还是指未来可能的Sonnet 4.x版本？
请确认一下，这样我能为你提供最准确的信息。"
```

**For Sub-agent**:
```markdown
## Error Reporting Protocol (错误报告协议)

当你遇到以下情况，**必须停止研究并明确报告**：

1. **目标不存在**：
   - 要研究的账号/产品/模型不存在
   - 示例输出：
   ```markdown
   ## ⚠️ 研究受阻

   **问题**: 无法找到"Claude Sonnet 4.5"的相关信息

   **调查结果**:
   - 访问Anthropic官网，最新版本是Claude 3.5 Sonnet（2024-10-22发布）
   - 未找到任何关于"4.5"版本的官方信息

   **建议**: 请主agent向用户确认是否指"Claude 3.5 Sonnet"
   ```

2. **访问受限**：页面无法加载、需要登录等
3. **数据不足**：无法收集到足够的3-5个完整示例

**禁止行为**：
- ❌ 默默地"修正"用户需求（如：把4.5改成3.5）
- ❌ 用相似内容替代（如：找不到A就研究B）
- ❌ 编造数据填补空白
```

---

### 问题5：主agent顺序launch sub-agents，而非并行

**Prompt明确要求**：
> **Important**: Launch all research agents concurrently (one tool call per agent in a single message) to collect information with maximum efficiency.

**实际执行**：
```
05:48:58 - Launch sub-agent #1
05:51:20 - Sub-agent #1 完成 (142秒)
05:51:20 - Launch sub-agent #2
05:52:36 - Sub-agent #2 完成 (70秒)
05:52:36 - Launch sub-agent #3
05:54:27 - Sub-agent #3 完成 (100秒)
```

**时间对比**：
- **实际耗时**：142 + 70 + 100 = 312秒
- **并行耗时**：max(142, 70, 100) = 142秒
- **效率损失**：170秒（54%的时间浪费）

**根本原因分析**：

1. **Prompt要求不够explicit**：
   - 说了"in a single message"，但没有show example
   - LLM可能不理解什么是"one tool call per agent in a single message"

2. **LLM的sequential thinking习惯**：
   - LLM天然倾向于"一步步来"
   - 需要**强制格式**来打破这个习惯

**建议修复**：
```markdown
### Stage 3: Parallel Research Execution

**MANDATORY: Launch ALL agents in ONE response (强制要求：一次性启动所有agents)**

You MUST make multiple tool_use blocks in a SINGLE assistant message, like this:

**Correct Example (正确示例)**:
```xml
<assistant_message>
  <text>Now launching 3 research agents in parallel...</text>

  <tool_use>
    <name>launch_perspective_agent</name>
    <input>
      <perspective_name>账号内容策略分析</perspective_name>
      <description>...</description>
      <query>...</query>
    </input>
  </tool_use>

  <tool_use>
    <name>launch_perspective_agent</name>
    <input>
      <perspective_name>竞品对比研究</perspective_name>
      <description>...</description>
      <query>...</query>
    </input>
  </tool_use>

  <tool_use>
    <name>launch_perspective_agent</name>
    <input>
      <perspective_name>技术热点分析</perspective_name>
      <description>...</description>
      <query>...</query>
    </input>
  </tool_use>
</assistant_message>
```

**Wrong Example (错误示例 - 禁止这样做)**:
```xml
<assistant_message>
  <text>Launching first agent...</text>
  <tool_use>
    <name>launch_perspective_agent</name>
    ...
  </tool_use>
</assistant_message>

<!-- 等待结果 -->

<assistant_message>
  <text>First agent done, launching second...</text>
  <tool_use>
    <name>launch_perspective_agent</name>
    ...
  </tool_use>
</assistant_message>
```

**Why This Matters**:
- Sequential launch: 300+ seconds
- Parallel launch: ~150 seconds
- **Efficiency gain: 2x faster**
```

---

## 优先级修复建议

### P0 - Critical (必须立即修复)

1. **Sub-agent输出格式强制约束**
   - 添加mandatory output template
   - 添加self-check checklist
   - 占比要求：70% raw data, 30% analysis

2. **Sub-agent错误报告机制**
   - 当无法完成任务时，明确报告而非自行修正
   - 禁止"默默替换"行为

3. **Main agent最终交付物标准**
   - 明确定义"小红书文章"的格式要求
   - 添加pre-publish checklist
   - 包含BAD/GOOD example对比

### P1 - High (高优先级)

4. **Main agent需求clarification机制**
   - 添加existence check（目标是否存在）
   - 添加ambiguity resolution流程
   - 示例对话template

5. **并行执行强制约束**
   - 提供explicit XML example
   - 强调"MUST in ONE message"
   - 解释efficiency gain

### P2 - Medium (中优先级)

6. **Main agent对sub-agent结果的验证**
   - 检查sub-agent是否真的研究了要求的目标
   - 验证数据完整性

---

## 总结

这次失败不是单一问题，而是**系统性的Prompt工程缺陷**：

1. **意图传递失真**：用户意图 → 主agent理解 → 子agent执行，每一层都有偏差
2. **质量控制缺失**：没有强制格式、没有self-check、没有错误报告
3. **效率设计缺陷**：明明要求并行，却顺序执行
4. **交付标准模糊**："小红书文章"没有明确的可执行定义

**核心教训**：
- ❌ 不要假设LLM会"理解"你的要求
- ✅ 要提供**mandatory format + example + checklist**
- ✅ 要设计**error handling**机制
- ✅ 要用**explicit constraints**打破LLM的默认习惯
