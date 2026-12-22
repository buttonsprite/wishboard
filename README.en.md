<img src="assets/brand/wordmark.svg" width="240" alt="Wishboard">

For a bare link and a dashboard request, immediately offer a simulated shop question about A sales trends, B channel rankings, C category mix or D product refunds, or ask the user to send a table. Wait for their choice before any setup.

**Give your agent a spreadsheet. See what changed when you open the report.**

[Open the live weekly report](https://buttonsprite.github.io/wishboard/weekly.html) · [Download the agent bundle](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-agent.zip) · [v0.8.0](https://github.com/buttonsprite/wishboard/releases/tag/v0.8.0) · [中文](README.md)

Send both lines to an assistant that can read GitHub. Attach an Excel, CSV or JSON file, or try the simulated store.

```text
https://github.com/buttonsprite/wishboard
Help me make a dashboard.
```

[![Simulated weekly sales on Xiaohongshu rose 26.1%. Apparel accounted for 40.5% of the increase.](assets/brand/weekly.png)](https://buttonsprite.github.io/wishboard/weekly.html)

[Sales](https://buttonsprite.github.io/wishboard/demo/sales.json) · [Channels](https://buttonsprite.github.io/wishboard/demo/channels.json) · [Category mix](https://buttonsprite.github.io/wishboard/demo/mix.json) · [Refunds](https://buttonsprite.github.io/wishboard/demo/refunds.json)

Each demo includes four ready-to-open dashboards and matching text reports. The same key findings appear in all three outputs. When comparing months, the agent can align both periods to the same day and distinguish the largest drop in value from the largest percentage decline.

### Keep asking questions

> How much did Xiaohongshu sales grow this week? Which category contributed the most?

The simulated shop sold ¥11,771 this week, up ¥2,435. Apparel accounted for ¥986 of the increase, or 40.5%.

> Which beauty product changed the most?

Sales of 云感精华水 rose from ¥1,398 to ¥1,872. Refunds also rose from ¥17 to ¥137. The spreadsheet doesn’t give a reason for the refunds.

[Category and product breakdown](examples/weekly.md) · [Aggregate-only copy](https://buttonsprite.github.io/wishboard/share.html) · [Sample CSV](examples/店铺经营.csv)

### Update next week

Keep the local project and tell your agent whether the new file replaces the full snapshot or adds new rows. Wishboard remembers the metric, filters, style and delivery format. It checks date coverage before reporting a change and supports ratios of totals, weighted averages and distinct counts.

Scheduled checks and threshold alerts are optional. They require a running local process or host scheduler. Wishboard does not send messages automatically.

**The interactive HTML and project history contain all cleaned records, even after filtering.** For recipients who only need the main figure and comparison, request the standalone summary and check its scope before sharing.

### For agents

Follow [SKILL.md](SKILL.md) in the user's language. If the user provides data and a clear goal, check the calculation and deliver the result directly. Reuse the saved settings for follow-ups.

Only the repository link and a generic request? Offer a simulated shop question about the sales trend, channel ranking, category mix or product refunds, or invite the user to send a spreadsheet. Wait for their answer. Show four previews of the same figures, wait for a style choice, then ask for the delivery format. Skip any decisions the user has already made or delegated.

[Sample answers](references/demo-results.json) · [Template catalog](references/templates.json) · [Agent CLI and updates](references/agent.md) · [Sources](references/usage.md) · [GitHub reporting](references/reporting.md)

### Downloads

- [Portable agent bundle](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-agent.zip). Unzip it and point the assistant at wishboard/SKILL.md. The bundled scripts use Node.js 20+ without a frontend installation.
- [Portable CLI](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-cli.mjs) and [offline npm package](https://github.com/buttonsprite/wishboard/releases/download/v0.8.0/wishboard-cli-0.8.0.tgz). Run `wishboard doctor` after installation. Local spreadsheet calculations work offline.
- [Doubao desktop plugin](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-doubao-plugin.zip). The developer package pairs the business skill with a CLI connector. Store availability depends on platform approval.
- [WorkBuddy ZIP](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-workbuddy.zip) and [Doubao guide](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-doubao.zip). The guide relies on the host’s own tools. See [platform differences](platforms/README.md).
- [Offline template picker](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard.html) and [SHA-256 checksums](https://github.com/buttonsprite/wishboard/releases/latest/download/SHA256SUMS.txt).

To choose a design, browse the [template gallery](https://buttonsprite.github.io/wishboard/) and [chart library](https://buttonsprite.github.io/wishboard/#components). Click **复制给 AI** and paste the selection into your conversation. It contains display preferences only. The gallery and built-in reports are in Chinese.

[Development](CONTRIBUTING.md) · [MIT](LICENSE) · [Third-party notices](references/THIRD-PARTY-NOTICES.txt)
