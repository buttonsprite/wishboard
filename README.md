# <img src="assets/brand/wishboard.svg" width="52" align="center" alt=""> Wishboard

**把这两行发给你的 AI，做几道选择题，就能把表格变成交互看板。**

```text
https://github.com/buttonsprite/wishboard
帮我做个数据看板。
```

**[直接开始](https://buttonsprite.github.io/wishboard/#start)**　·　[看 36 套风格](https://buttonsprite.github.io/wishboard/#styles)　·　[下载离线版](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard.html)　·　[English](README.en.md)

### 第一道题

当用户把这个链接交给 AI 并请求做看板时，按 [SKILL.md](SKILL.md) 开始。没有指定数据源时，第一条回复只问这道题，然后等用户选。无需先安装，也无需解释仓库。

> **想从哪里开始？**
>
> A. 用我的表格
>
> B. 先试一份示例
>
> C. 连接已有数据源

已经给了文件或来源，就跳过这题。先读表，再问一个能改变结果的问题。例如「你想看哪家店卖得最好，还是哪家最近掉得最快？」每次只问一题，已知的答案直接沿用。

[![同一份模拟店铺数据的六种看板，点击切换风格](assets/brand/gallery.png)](https://buttonsprite.github.io/wishboard/#styles)

### 同一份表，三种用法

| 你要做的事 | 可以拿到什么 |
|---|---|
| 自己查数 | 可筛选、可换风格、双击就能打开的 HTML |
| 发到工作群 | 结论和关键数字组成的短消息，可复制或保存为 TXT |
| 开周会 | 包含统计周期、对比表和数据说明的 Markdown 复盘 |

例如[这份门店流水](examples/含汇总的门店明细.csv)里有合计、重复表头、一笔退款和两行相同的 200 元流水。保留重复行时共 1,800 元。确认是重复录入后，保留一笔，实付变成 **1,600 元**。退款始终算在内。

[![在工作台切换主题、调整图表和导出看板](assets/brand/editor.png)](https://buttonsprite.github.io/wishboard/)

### 选择入口

- **能读 GitHub 的 AI**　先在对话中做选择。需要交付文件时，支持本地文件和 Node.js 20+ 的 agent 可使用[通用技能包](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-agent.zip)，无需 npm 安装。
- **只想在浏览器里做**　打开[选择向导](https://buttonsprite.github.io/wishboard/#start)，选择 Excel（.xlsx）、CSV、TSV 或 JSON，确认表格、用途和风格。在「预览 → 汇报」中切换简报和复盘。
- **WorkBuddy**　下载[上传包](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-workbuddy.zip)，按[导入指南](platforms/README.md)上传，开新任务说「帮我做个数据看板」。
- **豆包工作**　[引导版](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-doubao.zip)提供选择题、数据核对和汇报模板，依赖平台已有工具。属于开发者适配包，未在商店上架。
- **AI 读不到链接**　把 [SKILL.md 的原文](https://raw.githubusercontent.com/buttonsprite/wishboard/main/SKILL.md)发给它，或直接打开网页版。只能聊天的助手可以帮你选方案和写报告，不能代替本地程序运行脚本。

### 下次换表

在已导出的看板中点「编辑 → 数据 → 换表更新」，选择结构相同的新表，再选「沿用当前看板」。文件夹监视、只读 SQLite、GitHub 流量、版本下载和定时更新见[接入说明](references/usage.md)与[汇报指南](references/reporting.md)。默认只运行本次。

**分享前请检查明细。** 网页在浏览器里处理表格，导出的交互 HTML 内嵌完整的整理后明细，筛选不会删除它们。AI 助手及外部连接器的数据处理方式由各自环境决定。请勿把业务数据、令牌或含私密明细的看板提交到公开仓库。

### 开发与复用

```sh
node scripts/wishboard.mjs build --demo --theme swiss --out work/demo.html
node scripts/report.mjs --board work/demo.html --out work/report
```

[84 个组件](https://buttonsprite.github.io/wishboard/#components) · [机器可读目录](references/catalog.json) · [源码构建与测试](CONTRIBUTING.md) · [MIT](LICENSE) · [第三方声明](references/THIRD-PARTY-NOTICES.txt)
