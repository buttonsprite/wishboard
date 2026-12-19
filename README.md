<img src="assets/brand/wordmark.svg" width="240" alt="Wishboard">

**把表格交给 Agent，打开周报就能看到哪里变了。**

[看在线周报](https://buttonsprite.github.io/wishboard/weekly.html) · [下载 Agent 安装包](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-agent.zip) · [v0.6.0](https://github.com/buttonsprite/wishboard/releases/tag/v0.6.0) · [English](README.en.md)

把下面两行一起发给能读取 GitHub 的 AI。有 Excel、CSV 或 JSON 就一起发，没有表格也可以用模拟店铺试一次。

```text
https://github.com/buttonsprite/wishboard
帮我做个数据看板。
```

[![模拟店铺的小红书周报，销售额比上周增长 26.1%，服饰贡献了 40.5% 的增量](assets/brand/weekly.png)](https://buttonsprite.github.io/wishboard/weekly.html)

### 一份表，可以接着问

> 小红书这周多卖了多少？哪一类贡献最大？

模拟店铺本周卖了 11,771 元，比上周多 2,435 元。其中服饰多卖了 986 元，贡献了 40.5% 的增量。

> 美妆里，哪件商品的销售额变化最大？

云感精华水从 1,398 元涨到 1,872 元，增加 474 元。同期退款金额也从 17 元增至 137 元，值得先核对退款订单。原表没有记录退款原因。

[查看各品类和商品的复盘表](examples/weekly.md) · [查看不带明细的分享版](https://buttonsprite.github.io/wishboard/share.html) · [下载模拟数据](examples/店铺经营.csv)

### 下周发新表就行

告诉 Agent 这次给的是完整快照还是新增明细。保留上期的本地复盘目录，Agent 就能沿用指标、筛选、样式和交付格式。日期覆盖不足时会暂停比较。整体转化率、加权平均和去重人数各有对应的计算方式。

需要定期检查时，可以让 Agent 按指定日期和时间运行，或设置指标变化提醒。定时功能默认关闭，需要本地进程或宿主任务运行，消息不会自动外发。

**交互看板和复盘目录含全部整理后的明细，即使画面只显示一个渠道。** 只想让对方看汇总时，请让 Agent 生成独立分享版，发送前核对统计范围和指标名称。

### 给收到链接的 AI

按 [SKILL.md](SKILL.md) 执行。已有表格和明确问题时，先核对口径，再直接分析和交付。追问或更新时复用已有设置。只在用户的决定会影响结论或分享范围时提问。

只有链接和“帮我做个数据看板”时，先问一道题，等用户选择。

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
> 也可以直接发自己的表格。

按所选问题展示同一批数字的四种小样，等用户选风格，再单独问交付格式。已明确或委托的选择直接沿用。

[销售趋势](https://buttonsprite.github.io/wishboard/?sample=sales) · [渠道排名](https://buttonsprite.github.io/wishboard/?sample=channels) · [品类构成](https://buttonsprite.github.io/wishboard/?sample=mix) · [商品退款](https://buttonsprite.github.io/wishboard/?sample=refunds)

[示例结果](references/demo-results.json) · [模板目录](references/templates.json) · [复盘与追问命令](references/agent.md) · [数据源](references/usage.md) · [GitHub 运营复盘](references/reporting.md)

### 安装与使用

| 使用环境 | 下载和说明 |
| --- | --- |
| 能执行本地命令的 Agent | [通用安装包](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-agent.zip)。解压后让助手读取 wishboard/SKILL.md。需要 Node.js 20+，无需安装前端依赖。 |
| WorkBuddy | [上传包](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-workbuddy.zip)。可直接导入 ZIP，执行能力取决于宿主。 |
| 豆包工作 | [引导版](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-doubao.zip)。使用平台已有能力，不包含本地执行脚本。 |
| 浏览器 | [离线模板库](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard.html)。双击即可选样、复制给 AI。 |

[平台差异](platforms/README.md) · [SHA-256 校验值](https://github.com/buttonsprite/wishboard/releases/latest/download/SHA256SUMS.txt)

如果想自己选样，可以从 [5 种布局和 36 套风格](https://buttonsprite.github.io/wishboard/) 里挑一张，按需加选 [图表组件](https://buttonsprite.github.io/wishboard/#components)。点「复制给 AI」，粘贴回原对话。模板只包含展示偏好，不携带表格。

<details>
<summary>在本地复现上面的周报</summary>

在解压后的 wishboard 目录执行。第一次会创建专用复盘目录，后续追问会保留小红书筛选条件。

```sh
node scripts/wishboard.mjs run "examples/店铺经营.csv" --title "渠道销售周报 · 模拟数据" --metric 销售额 --group 渠道 --filter 小红书 --period 7 --layout compare --drill 渠道,品类,商品 --format all --out work/weekly
node scripts/wishboard.mjs explain --project work/weekly --where '{"品类":"美妆"}' --by 商品
node scripts/wishboard.mjs share --project work/weekly --title "小红书周报（模拟数据）" --out work/share.html
```

</details>

[开发与测试](CONTRIBUTING.md) · [MIT](LICENSE) · [第三方声明](references/THIRD-PARTY-NOTICES.txt)
