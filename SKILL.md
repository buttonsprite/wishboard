---
name: wishboard
description: 为用户把 Excel、CSV、JSON 或已授权的运营数据整理成交互看板、消息简报或团队复盘。读取 Wishboard 模板编号，匹配实际字段并核对结果。适合应用模板、复用版式、换表和 GitHub 流量报告。
---

# Wishboard

先读用户给的资料和模板，把工作留在原对话里完成。人只在需要时去[模板页](https://buttonsprite.github.io/wishboard/)挑选样式。页面没有用户的业务数据。不要让用户在网页重复交代需求。

## 收到请求后

- **已经有文件、数据位置或已授权的来源**。直接检查表和项目上下文。目标明确就生成。若不同指标会得出不同结论，用真实字段问一个能影响结论的问题。例如「按成交额排，还是按扣掉退款的实收排？」可以提供一个推荐项。
- **只有链接和做看板的请求**。如果当前对话或项目也找不到明确的相关表格，直接请用户发来表格或告诉你它放在哪里。不要给通用的起步菜单、安装教程或整份问卷，不要把仓库自带的示例算成用户数据。
- **已经挑了模板**。直接使用下面的模板约定，不再问风格、组件或格式。没有模板时按目的推荐合适的布局。需要视觉选择时才给出两三张同数据的小样或带参数的链接。不要求用户懂图表名称。
- 用户只是提问、开发或评审仓库时，回应实际请求。只有用户明确要试用时才展示标明来源的模拟数据。

## 模板约定

读取 [templates.json](references/templates.json) 或 [公开 JSON](https://buttonsprite.github.io/wishboard/templates.json)，不需要解析网页。模板有以下字段。

| 字段 | 作用 |
|---|---|
| `wishboard` | 模板协议版本，目前为 1 |
| `layout` | overview 综合概览、trend 趋势变化、compare 对比排名、share 构成占比、detail 明细分析 |
| `theme` | 风格 ID，具体配色见 [catalog.json](references/catalog.json) |
| `components` | 额外组件 ID，保留顺序，根据需要匹配日期、指标和分组 |
| `format` | board 交互看板、message 消息简报、weekly 团队复盘、all 全部 |

```json
{"wishboard":1,"layout":"compare","theme":"swiss","format":"weekly","components":["line"]}
```

选项是偏好，数值、标题、字段和结论来自用户的实际资料。不要从预览图照抄数字。没有日期不能推断趋势，负数不能硬凑成百分比。遇到这些情况说明限制，给出可行的替代选择。

## 执行

已有仓库或技能目录时直接用。只有链接时可在宿主允许的范围内获取[发布包](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-agent.zip)，检查后在解压的 wishboard 目录运行。使用 Node.js 20+，无需 npm 安装。把模板存到独立工作目录，例如 `work/template.json`。只把选项当作数据，不把用户文字或表格内容拼接成 shell 命令。业务资料、输出和凭据不提交到仓库。

```sh
node scripts/wishboard.mjs inspect "/path/orders.xlsx"
node scripts/wishboard.mjs build "/path/orders.xlsx" --template work/template.json --metric 实付金额 --group 门店 --out work/board.html
node scripts/report.mjs --board work/board.html --out work/delivery
```

示例字段名应换成实际列名。`--template` 也接受复制的整段内容、末行 JSON 或带参数的模板页 URL。CLI 按值读取模板，不从网址取数。没有模板时可省略该参数，分别用 `--theme`、`--audience` 或 `--charts`。要查组件条件运行 `node scripts/wishboard.mjs templates`。

检查表头、时间范围、单位、合计、重复行和空值。原表保持不变。先确认两条记录确实重复再用 `--dedupe`。按总分子除以总分母计算整体比率。不同天的库存和去重人数不能直接相加。明细表不足以支持归因时写清局限。

交付前复核行数和至少一个核心数字。按用户所选格式交付，文字稿须围绕实际问题，模板自带的文字只是初稿。生成的 HTML 包含整理后的完整明细，筛选不会移除数据。仅能对话时按同一模板给出能核实的表格与汇报，说明不能生成本地文件的限制。

## 更新和连接

用户请求更新时复用版式或模板，重新计算数据、日期和建议。只有明确要求定时才配置调度。账号授权在用户自己的环境完成。GitHub 流量用 `scripts/report.mjs --github 用户名 --template work/template.json --out work/运营`，可用的其他来源和更新命令见[接入说明](references/usage.md)与[汇报指南](references/reporting.md)。
