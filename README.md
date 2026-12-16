<img src="assets/brand/wordmark.svg" width="240" alt="Wishboard">

**把数据交给 AI，把喜欢的样子选给它。**

```text
https://github.com/buttonsprite/wishboard
帮我做个数据看板。
```

**[选模板，复制给 AI](https://buttonsprite.github.io/wishboard/)**　·　[看图表组件](https://buttonsprite.github.io/wishboard/#components)　·　[English](README.en.md)

**先选想知道的事，再看同一份数据的四张小样，最后选交付格式。** 每次只答一道题。选过的内容不用再答。你也可以直接提供一张表，或把喜欢的模板复制给 AI。

### 给收到链接的 AI

按 [SKILL.md](SKILL.md) 分轮进行，每问一题就等用户回答。仓库是工具，不要默认分析仓库。只有链接和“帮我做个数据看板”时，直接给下面的第 1 题，不要先装软件、询问文件路径或自行完成后续步骤。

> 先用一份模拟店铺数据试试。你最想看什么？
>
> A. 销售额最近是涨是跌？
>
> B. 哪些渠道卖得最好？
>
> C. 销售额主要来自哪些品类？
>
> D. 哪些商品的退款金额最高？
>
> 也可以直接发自己的表格，我会按实际内容出题。

1. 已有表格时，先看真实字段，改用能回答的业务问题。等用户选目标。
2. 展示同一批数字的几个样式，让用户看图选风格并等待。示例 A、B、C、D 分别可用[销售趋势](https://buttonsprite.github.io/wishboard/?sample=sales)、[渠道排名](https://buttonsprite.github.io/wishboard/?sample=channels)、[品类构成](https://buttonsprite.github.io/wishboard/?sample=mix)、[商品退款](https://buttonsprite.github.io/wishboard/?sample=refunds)的专属小样。真实数据用本地 preview 命令。
3. 另起一轮，选交互看板、消息简报、团队复盘或三种都要。等用户选定再交付。仅跳过用户已明确选择或授权代选的步骤。普通的“做看板”不等于只要网页。

[示例结果与成品链接](references/demo-results.json) · [模板目录](references/templates.json) · [命令说明](references/usage.md)

[![同一张表的六种呈现方式，选中后点「复制给 AI」](assets/brand/gallery.png)](https://buttonsprite.github.io/wishboard/)

### 想让它照着哪一张做？

打开模板页，点选喜欢的画面，按需选图表组件和汇报格式。点 **复制给 AI**，回到原来的对话粘贴。AI 可以读取你选的布局、风格、交付格式和额外图表。页面只用模拟数据预览，你的表格留在原来的工作环境里。

| 这次想知道什么 | 可以从这里选 |
|---|---|
| 哪家店表现最好？ | [瑞士网格 · 对比排名](https://buttonsprite.github.io/wishboard/?layout=compare&theme=swiss&format=board) |
| 从哪天开始下滑？ | [夜航终端 · 趋势变化](https://buttonsprite.github.io/wishboard/?layout=trend&theme=terminal&format=weekly) |
| 哪些品类撑起了销量？ | [晨报 · 构成占比](https://buttonsprite.github.io/wishboard/?layout=share&theme=press&format=board) |

5 种布局、36 套风格、84 个组件。交付可以是能筛选的网页、适合发群的短消息，或带比较表的团队复盘。也可以直接让 AI 选。

### AI 怎样使用模板

网页给出的是不含业务数据的模板。例如：

```json
{"wishboard":1,"layout":"compare","theme":"swiss","format":"weekly","components":["line"]}
```

模板可以用在不同表格上。AI 先匹配真实的指标、日期和分类，核对数字，再交付。缺少日期就不画虚构的趋势。用[模拟门店流水](examples/含汇总的门店明细.csv)试一次，确认同一笔 200 元只计一次后，城南 1,100 元、城北 500 元，退款已经扣除。

```sh
node scripts/wishboard.mjs inspect "examples/含汇总的门店明细.csv"
node scripts/wishboard.mjs build "examples/含汇总的门店明细.csv" --template examples/template.json --metric 实付金额 --group 门店 --dedupe --out work/board.html
node scripts/report.mjs --board work/board.html --out work/report
```

[Agent 使用指南](SKILL.md) · [可直接读取的 JSON](https://buttonsprite.github.io/wishboard/templates.json) · [换表与更新](references/usage.md) · [汇报格式](references/reporting.md)

### 给不同助手

- 能读仓库的 AI 可以直接看[技能原文](https://raw.githubusercontent.com/buttonsprite/wishboard/main/SKILL.md)。需要运行本地脚本时用 [Agent 包](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-agent.zip)，支持 Node.js 20+，不必安装前端依赖。
- [WorkBuddy 上传包](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-workbuddy.zip)和[豆包工作引导版](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-doubao.zip)的能力不同，详见[平台说明](platforms/README.md)。没有执行环境的助手可以用模板做分析和写汇报。
- [离线模板页](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard.html)也能挑选和复制。成品 HTML 可在浏览器里重新编辑。

**分享模板时不会带走表格。** 分享生成的交互看板则会包含整理后的完整明细，即便做过筛选。请在自己的授权环境中处理敏感数据，分享前先核对。

[开发与测试](CONTRIBUTING.md) · [MIT](LICENSE) · [第三方声明](references/THIRD-PARTY-NOTICES.txt)
