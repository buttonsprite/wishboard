# <img src="assets/brand/wishboard.svg" width="52" align="center" alt=""> Wishboard

**Ask your AI to turn a spreadsheet into a dashboard, one choice at a time.**

```text
https://github.com/buttonsprite/wishboard
Help me make a dashboard.
```

[Try the guided demo](https://buttonsprite.github.io/wishboard/#start) · [Compare 36 looks](https://buttonsprite.github.io/wishboard/#styles) · [Offline HTML](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard.html) · [中文](README.md)

If a user shares this repo and asks for a dashboard, follow [SKILL.md](SKILL.md) in their language. When the data source is unknown, ask **just one question** and wait.

> **Where would you like to start?**
>
> A. Use my spreadsheet
>
> B. Try sample data
>
> C. Connect an existing source

If the user has already supplied a file, inspect it first and offer choices grounded in its columns. Show the same numbers in different layouts before asking for a visual preference. Avoid asking for installation upfront.

[![Six dashboard styles using identical synthetic shop data](assets/brand/gallery.png)](https://buttonsprite.github.io/wishboard/#styles)

### Choose a way to work

- Open [the browser workbench](https://buttonsprite.github.io/wishboard/) or download the standalone HTML. Import XLSX, CSV, TSV or JSON, choose an audience, a metric and a theme. The interface and generated report templates are currently in Chinese.
- Give a file-capable agent the [portable skill](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-agent.zip). The bundled CLI needs Node.js 20+ and no package installation. If your assistant cannot read GitHub, paste the [plain instructions](https://raw.githubusercontent.com/buttonsprite/wishboard/main/SKILL.md) or use the browser demo.
- Export an interactive HTML, copy a short text update, or save a Markdown review. Choose a different theme or try one of the [84 components](https://buttonsprite.github.io/wishboard/#components). Reuse an exported dashboard with a new, compatible file.

```sh
node scripts/wishboard.mjs build --demo --theme swiss --out work/demo.html
node scripts/report.mjs --board work/demo.html --out work/report
```

The browser app processes imports locally. **Interactive exports contain all cleaned rows**, even when filtered. Share an aggregated copy if needed. Your agent and connectors have their own data policies. Never commit private spreadsheets or credentials.

[Development](CONTRIBUTING.md) · [Platform packages](platforms/README.md) · [MIT](LICENSE) · [Third-party notices](references/THIRD-PARTY-NOTICES.txt)
