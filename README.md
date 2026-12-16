<img src="assets/brand/wordmark.svg" width="240" alt="Wishboard">

**把数据交给 AI，把喜欢的样子选给它。**

```text
https://github.com/buttonsprite/wishboard
帮我做个数据看板。
```

**[选模板，复制给 AI](https://buttonsprite.github.io/wishboard/)**　·　[看图表组件](https://buttonsprite.github.io/wishboard/#components)　·　[English](README.en.md)

如果你是收到链接的 AI，请读 [SKILL.md](SKILL.md) 和[模板目录](references/templates.json)。先看用户给的资料和已有选择。能做就直接做，只有缺少关键数据或判断时才问一个具体问题。不要先让用户选文件类型、配置工具或打开网页。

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
