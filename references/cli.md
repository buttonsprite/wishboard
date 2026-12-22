# Wishboard CLI

需要 Node.js 20+。通过宿主连接器使用时，由宿主处理安装和本机文件权限。独立使用时，可从 GitHub Release 取得单文件 wishboard-cli.mjs，以 `node wishboard-cli.mjs` 代替下文中的 `wishboard`。安装包内置计算逻辑和网页模板，无需在项目中安装前端依赖。

## 开始

```sh
wishboard --version
wishboard doctor
wishboard inspect "门店.csv"
wishboard run "门店.csv" --metric 实付金额 --group 门店 --format all --out "我的周报"
wishboard explain --project "我的周报" --by 门店
wishboard share --project "我的周报" --out "门店汇总.html"
```

版本与健康检查返回 JSON，不改写业务文件。首次运行用独立的空输出目录。后续复用同一目录，先区分完整表和增量表。换表失败时保留上次成功版本。输出目录及交互 HTML 含全部明细。分享版不带表格行、文件名、筛选值或执行脚本，分享前仍需核对数字及标题。

## 常用参数

| 想做什么 | 参数 |
|---|---|
| 整体转化率 | --metric 成交人数 --other 访客数 --op ratio --label 整体转化率 |
| 加权单价 | --metric 单价 --other 件数 --op weighted |
| 统计不同订单 | --metric 订单号 --op distinct |
| 最近一周对比前七天 | --period 7 |
| 本月和上月同期 | --compare month |
| 指定时间 | --from 2026-12-01 --to 2026-12-14 |
| 逐层分析 | --drill 渠道,品类,商品 |
| 全量替换 | run 新表.xlsx --mode replace --out 我的周报 |
| 追加新明细 | run 新表.xlsx --mode append --key 订单号,行号 --out 我的周报 |

先核对分子和分母能否相加。比率变化同时区分百分点与相对变化率。只有可比的分组才计算变化，上期非正数时不报相对变化率。新增行主键必须实际唯一，未指定主键时只追加严格晚于历史末日的完整日期。

## 返回结果

成功时退出码为 0，结果写入标准输出。运行错误返回非零退出码和错误说明。核对 metric.value、comparison、lead、audit、files。追问不改写看板。日期缺失、列名变化、金额单位冲突或重复键都应先核实。不要把原始文件、项目历史或日志作为对外汇总。
