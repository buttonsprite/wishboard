# 同一份数据，三种交付

交互看板让人自己筛选。消息简报给需要快速知道结果的人。团队复盘保留比较表、统计范围和下一步。导出的 HTML 中点「汇报」可以切换两种文字稿。编辑时从「导出 → 简报与复盘」进入。

## 应用网页选择

手头有模板时，把复制内容保存在 work/template.json，运行下列命令。脚本也接受带有模板参数的网址。文字输出默认跟随模板的 format。生成过程用到的中间 HTML 包含完整数据，只交付用户选择的格式。

```sh
node scripts/wishboard.mjs build "examples/含汇总的门店明细.csv" --template examples/template.json --metric 实付金额 --group 门店 --dedupe --out work/sample.html
node scripts/report.mjs --board work/sample.html --out work/review
```

GitHub 数据源用 `node scripts/report.mjs --github OWNER --template examples/template.json --out work/operations`。项目和每日流量按各自粒度计算，缺失的业务字段需另行确认。

## 处理自己的表

在解压得到的 wishboard 文件夹里运行下列命令。用 Node.js 20 或以上版本即可，不需要 npm 安装。让用户选择目标指标，保留原始文件。这里用模拟的门店明细试跑。

```sh
node scripts/wishboard.mjs inspect "examples/含汇总的门店明细.csv"
node scripts/wishboard.mjs build "examples/含汇总的门店明细.csv" --metric 实付金额 --group 门店 --dedupe --theme swiss --out "work/门店.html"
node scripts/report.mjs --board "work/门店.html" --out "work/交付" --format all
```

示例中有一笔 200 元的重复交易，去重后四行共 1,600 元。真实资料须先确认重复记录是否应删除。普通表格优先按已保存的主指标和当前筛选范围计算，旧版没有指定主指标时使用首个可汇总指标。详见[Agent 复盘命令](agent.md)。只计算已有数据能回答的问题，交付前核对主指标和单位。必要时按使用场景改写建议。Excel 更新时先用 `wishboard.mjs build 新表.xlsx --reuse 旧看板.html --out 新看板.html`，再对新看板执行 report。

## 处理 GitHub 项目

本人账号在自己的终端完成 `gh auth login`，已有登录无需重复操作。先检查 `gh api user --jq .login` 与用户指定的账号一致。请将 OWNER 换成该用户名。仅查询本人公开的原创仓库，排除主页和 Fork。需要读取项目流量的权限。普通 Star 和 Fork 看板另见 [usage.md](usage.md)。

```sh
node scripts/report.mjs --github OWNER --view compare --theme swiss --format all --out "work/运营"
```

| 想做什么 | 选择 |
|---|---|
| 先看项目对比、每天克隆、版本下载 | `--view compare`、`--view trend`、`--view versions`。控制明细区默认打开哪一页 |
| 选择配色、版式和图形 | `--theme swiss`，也可用 [目录](catalog.json) 中的其他风格 |
| 只要网页、短消息、团队复盘，或者都要 | `--format board`、`message`、`weekly`、`all` |

输出目录会保留上次结果和「设置.json」。下次对同一目录运行 `node scripts/report.mjs --github OWNER --out "work/运营"` 即可按原选项更新。选择其他格式时，只刷新所选格式，注意旧文件的日期。复用界面设置可以单独传 `--settings "设置.json"`。项目中文名可用 `--aliases "名称.json"` 指定，内容是仓库名到显示名的映射。使用已有快照时将 `--github OWNER` 换成 `--snapshot "本次.json" --previous "上次.json"`。首次运行可省略上次快照。

克隆量按各项目共同覆盖的连续日期计算，上限 14 日。只有整整 14 天时才比较前后 7 天。去重数仅适用于原始窗口，不跨项目加总。ZIP 统计公开 Release 的上传附件，不包含自动生成的源码包。新增下载以同一仓库和附件 ID 为准。首次记录、附件替换或计数回落时不推算增量。

「下周主推」按整个观察期的克隆量排序，同量时用累计 ZIP 下载辅助判断。它反映试推优先级。需要核实实际使用人数时，请另查真实反馈或已有的产品使用数据。若任务目标是涨 Star、衡量投放或收入，单独按相应口径判断，不套用试推建议。

## 更新与权限

report 每次运行一次，结束即退出。要持续更新，让宿主的定时任务重复同一条命令，先校验实际执行环境中能找到 node 与 gh。使用绝对路径和相同的专用输出目录。失败时提示原因，不把旧文件当本期结果。安排新任务前核实已有同类任务，未明确要求时保留原来的开关。要停止时暂停对应定时任务。已打开的 HTML 需刷新。

ZIP 能力包可以单独转交。不要把输出目录、包含明细的 HTML、账号快照或登录凭据作为能力包转发。
