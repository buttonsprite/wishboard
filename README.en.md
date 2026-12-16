<img src="assets/brand/wordmark.svg" width="240" alt="Wishboard">

**Your AI works with the data. You pick the design.**

```text
https://github.com/buttonsprite/wishboard
Help me make a dashboard.
```

[Choose a template](https://buttonsprite.github.io/wishboard/) · [Browse 84 components](https://buttonsprite.github.io/wishboard/#components) · [中文](README.md)

If you are an agent, read [SKILL.md](SKILL.md) and the [machine-readable catalog](references/templates.json). Use the data and choices the user already provided. Ask one concrete question only if a missing input or decision materially affects the result. If the request is just a link and “make me a dashboard”, ask them to share the table or identify its location. Avoid setup menus.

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
