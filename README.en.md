<img src="assets/brand/wordmark.svg" width="240" alt="Wishboard">

**Your AI works with the data. You pick the design.**

```text
https://github.com/buttonsprite/wishboard
Help me make a dashboard.
```

[Choose a template](https://buttonsprite.github.io/wishboard/) · [Browse 84 components](https://buttonsprite.github.io/wishboard/#components) · [中文](README.md)

If you are an agent, follow [SKILL.md](SKILL.md) in the user's language. Pause after each question. Skip only explicit choices or delegated decisions.

1. Read the supplied data and offer useful analysis questions. If you only have this link and a dashboard request, ask the user to pick a question about the **simulated shop** (sales trend, channel ranking, category mix or product refunds), or send their own spreadsheet. Wait.
2. Compute the figures. Show multiple visual previews using the same data. Ask which style they prefer and wait.
3. Ask how to deliver the result: an interactive page, a short message, a team review, or all three. Wait for their answer before generating the requested files.

[Demo figures and dashboard links](references/demo-results.json) · [Template IDs](references/templates.json)

[![Six different previews of one synthetic shop dataset](assets/brand/gallery.png)](https://buttonsprite.github.io/wishboard/)

### Pick and paste

Select a layout and style, add optional charts, choose a delivery format and click **复制给 AI** (copy for AI). Paste into the original conversation. The gallery uses only demo data. The handoff contains stable IDs, no rows, filenames, credentials or absolute paths. The AI maps the template to the actual fields.

```json
{"wishboard":1,"layout":"compare","theme":"swiss","format":"weekly","components":["line"]}
```

You can use a JSON file, the copied text, or a [template URL](https://buttonsprite.github.io/wishboard/?layout=compare&theme=swiss&format=weekly&components=line) with the bundled Node.js 20+ CLI. To try the store fixture, the repeated order in this specific example has been confirmed as a duplicate.

```sh
node scripts/wishboard.mjs build "examples/含汇总的门店明细.csv" --template examples/template.json --metric 实付金额 --group 门店 --dedupe --out work/board.html
node scripts/report.mjs --board work/board.html --out work/report
```

The gallery and built-in report text are in Chinese. Ask your assistant for a localized summary if needed. The interactive dashboard contains all cleaned rows. Review it before sharing. Access to files, web pages and scheduled execution depends on the host.

[Portable agent bundle](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-agent.zip) · [Offline picker](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard.html) · [Platform packages](platforms/README.md) · [Development](CONTRIBUTING.md) · [MIT](LICENSE)
