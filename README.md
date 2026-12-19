<img src="assets/brand/wordmark.svg" width="205" alt="Wishboard">

**把表格交给 Agent，直接问哪里变了。**　[在线周报](https://buttonsprite.github.io/wishboard/weekly.html) · [下载 v0.7.0](https://github.com/buttonsprite/wishboard/releases/tag/v0.7.0) · [English](README.en.md)

### 只有链接和“帮我做个数据看板”时

Agent 第一轮直接问下面这道题，然后等回答。此时无需再查文件、下载项目、安装或运行命令。已有数据时直接按 [SKILL.md](SKILL.md) 分析。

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

**选完问题再读一份对应的示例。** [A 销售](https://buttonsprite.github.io/wishboard/demo/sales.json) · [B 渠道](https://buttonsprite.github.io/wishboard/demo/channels.json) · [C 品类](https://buttonsprite.github.io/wishboard/demo/mix.json) · [D 退款](https://buttonsprite.github.io/wishboard/demo/refunds.json)

1. 简述模拟数据的 `lead`，内嵌 `preview` 四张小样，附 `enlarge` 放大链接。只问风格，等用户选 A 晴空蓝、B 夜航终端、C 晨报或 D 瑞士网格。
2. 另问交付格式，等用户选 A 交互看板、B 消息简报、C 团队复盘或 D 三种都要。
3. 直接给已选 `styles[].url`、`message` 或 `weekly` 的对应成品。用链接即可，要求本地文件时下载所选文件。无需重新生成。已经指定的选项不重复问。
4. 追问第一名的分项时沿用这份 JSON 的 `followUp`。看板周期用 `rolling`，问“上个月”或“上月同期”用 `month`，写明两期日期。减少额看 `largestDecrease`，降幅看 `largestRateDrop`。其他问题见 [Agent 指南](references/agent.md)。

### 用自己的数据

把以下两行和 Excel、CSV 或 JSON 一起发给能读取 GitHub 的 AI。你也可以直接指定业务问题，或从[模板库](https://buttonsprite.github.io/wishboard/)挑选样式，Agent 会按[模板目录](references/templates.json)读取偏好。

```text
https://github.com/buttonsprite/wishboard
帮我做个数据看板
```

[![小红书销售周报，使用模拟数据](assets/brand/weekly.png)](https://buttonsprite.github.io/wishboard/weekly.html)

> 这周哪个品类贡献了最多增长？美妆里哪件商品变化最大？

模拟店铺的小红书销售额多了 2,435 元，其中服饰贡献了 40.5%。美妆里云感精华水多卖了 474 元，同期退款金额从 17 元增至 137 元。原表没有记录退款原因。

[看复盘表](examples/weekly.md) · [看汇总分享版](https://buttonsprite.github.io/wishboard/share.html) · [下载模拟表](examples/店铺经营.csv)

下周发新表时说明是完整快照还是新增明细。保留上期复盘目录即可复用指标、筛选、风格和格式。定时检查和提醒默认关闭。**交互原件和复盘目录包含全部明细。** 给只需要主指标的读者，请单独生成汇总分享版。

### 安装

- [通用 Agent 包](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-agent.zip) 解压后让助手读 wishboard/SKILL.md。运行本地脚本需要 Node.js 20+，无需安装前端依赖。
- [WorkBuddy 上传包](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-workbuddy.zip) 可直接导入。[豆包工作引导版](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-doubao.zip) 使用宿主工具，不含本地脚本。[平台说明](platforms/README.md)
- [离线模板页](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard.html) 支持 5 种布局、36 套风格和 84 个图表组件。模板只记录展示偏好。

[校验值](https://github.com/buttonsprite/wishboard/releases/latest/download/SHA256SUMS.txt) · [数据源](references/usage.md) · [GitHub 运营复盘](references/reporting.md) · [开发与测试](CONTRIBUTING.md) · [MIT](LICENSE) · [第三方声明](references/THIRD-PARTY-NOTICES.txt)
