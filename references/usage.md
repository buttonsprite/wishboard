# 换表和自动更新

## 从问题到交付

内置模拟店铺可在选好问题、风格、格式后直接交付。例如 `node scripts/wishboard.mjs deliver --demo --topic refunds --choice C --format all --out work/refunds`。线上成品地址见 [示例结果](demo-results.json) 的 ready 字段。仅真实表格或自定义样式需要在本地生成小样。

真实表格可以直接交给 Agent 处理。核对目标和口径后按已有偏好交付。需要选择风格时再用 preview 展示多个同数据小样，按已选择的风格和格式生成。复用、追加和分享请看[Agent 复盘命令](agent.md)。

```sh
node scripts/wishboard.mjs topics
node scripts/wishboard.mjs preview --demo --topic sales --out work/looks.html
node scripts/wishboard.mjs deliver work/looks.html --choice C --format all --out work/delivery
```

自有数据使用 `preview 表格.xlsx --layout compare --metric 销售额 --group 渠道 --out work/looks.html`。其他布局可选 overview、trend、share、detail。可加 `--period 30`、`--sheet 明细` 或 `--styles sky,terminal,press,swiss`。用 `preview --board 上次.html --out work/looks.html` 可以复用已有的看板。小样 HTML 含明细，应与源资料同样保管。deliver 接受小样上标记的字母或风格名，格式可选 board、message、weekly、all。用户改变选择时使用新的输出目录。

## 选模板

打开 [模板页](https://buttonsprite.github.io/wishboard/) 或双击 `assets/wishboard.html`。点缩略图选模板，点右下角箭头看放大预览。需要更多图表时在「图表组件」里加选。选汇报格式后点「复制给 AI」，将内容连同需要解决的问题一起粘贴给助手。模板不携带明细。可以不打开网页，让 AI 根据手头的资料直接生成。

## 复用看板

下一期将新表与此前的版式交给助手，或在已生成的交互 HTML 中选「编辑 → 数据 → 换表更新」。兼容的表格可以沿用原版式。导出的 HTML 含完整明细，分享前注意脱敏。浏览器处理本地导入的文件，AI 助手和连接器如何处理数据取决于所在环境。

## 交给 agent

以下命令在 Wishboard 目录里运行。Node.js 20+ 即可运行已打包的脚本。普通用户可以直接把本段话和文件交给 agent。

> 帮我用 Wishboard 做看板。检查表头、合计行和缺失值。让我选给谁看、喜欢哪个样子，其他你来做。把可以双击打开的网页和整理后的表一起给我。

```sh
node scripts/wishboard.mjs inspect "examples/含汇总的门店明细.csv"
node scripts/wishboard.mjs build "examples/含汇总的门店明细.csv" --title 门店复盘 --theme press --audience team --out output/门店.html --config output/门店.json
node scripts/wishboard.mjs build "examples/店铺经营.csv" --metric 订单量 --group 渠道 --charts spark,stream,donut,rank,table --period 30 --theme terminal --out output/订单.html
```

- 打开[图鉴](../examples/风格与组件图鉴.html)可直接比较 36 套风格和 84 个组件。实际交付时，用真实表格替换预览数据。
- 查看全部组件和风格可运行 `node scripts/wishboard.mjs catalog`。输出为 JSON，`id` 可直接用于命令行。每个组件的 `date`、`two`、`cross` 依次表示需要时间列、第二个数值字段、第二个分类。
- `--header 2` 指定从 1 数起的表头行，`--sheet 明细` 指定 Excel 工作表。默认第一张可见工作表。合计和小计会排除，`--keep-totals` 可保留。只有确认整行重复时才用 `--dedupe`。每次只读取一张表。文件上限 16 MB，明细建议不超过 10 万行、200 列和 200 万格。公式仅取已保存的结果。
- 可用 `--clean 输出.csv` 保存清洗后全表。默认金额求和，比例、均价等取简单平均，空值不当 0。带百分号的数据按百分点存储。金额前缀取自货币符号，常见中文金额字段无符号时默认人民币。金额不能跨币种直接相加。按日使用源数据日期，不跨时区换日。按周从周一算起。近 N 天以整张表最新日期为止，比较其前 N 天，按日检查两期覆盖，缺日或上期没有有效正值时不展示涨跌幅。整段缺日期时折线只呈现有记录的时点。趋势中的缺组按零堆叠。排名条形图只取前八项，环图超六组会合并尾部，分组表可翻页。散点图数量过大时等距抽样展示。箱线图两端为最小值和最大值。
- `--other 列名` 指定双指标组件的第二列。比值图只保留两个指标都有数值的行，两列分别求和再相除。目标进度要求同单位。阶段漏斗按分类首次出现的顺序或指定的数值列依次排列，先核对阶段定义。桑基图表示两个分类之间的金额或数量分布，不能据此推断先后次序。
- `--op sum|mean|max|min|median|count|last` 指定计算方式。last 取输入顺序中最后一个非空值。按日期和渠道统计时先确认一行代表什么，避免重复加总去重人数或跨周期存量。无金额列时可用「记录数」。如需占比或转化率，优先按分子和分母先分组求和再相除，避免直接平均比率。
- `--reuse 旧看板.html` 会复用设置和之前的清洗选择。也能使用 `--reuse 版式.json`，这种方式仅保留设计和字段信息，清洗选项需重新传入。可编辑 JSON 的 spec.widgets。m、dim、split、other 是 columns 中从零开始的指标、分组、第二分组和第二指标索引。m 为 -1 表示计数。span 是占 12 列中的几列。unit 取 day、week 或 month。手改 id 时删除该组件的 slot，以免切换主题时被预设重置。重跑前核对单位、列名、标题和筛选器。输出目录应与数据目录分开。

## 自动更新

先选一种，按需开启。建议对 agent 说「帮我用下面的方法设置自动更新。先让我选来源和保存位置，试跑一次，核对行数和金额后再开启。告诉我到哪里看，怎样停止。」不要把密码或令牌粘贴给 agent。

### 1. 文件或文件夹

创建一个单独的「每周报表」文件夹，仅放结构相同的明细，先放一份。让 agent 运行下面的命令，把路径换成实际位置。已有看板可加 `--reuse "上周.html"`。

```sh
node scripts/wishboard.mjs watch "/path/每周报表" --out "/path/看板.html" --seconds 3
```

看到输出路径和行数后双击 HTML。放入新表后每隔 3 秒检查一次，只读最近修改的一份，永不合并多期。首次生成成功后，若下一份文件字段不匹配或读取失败，保留上次结果并在终端报错。刷新浏览器，核对页尾时间、明细数和一个数字。保持终端打开，按 Ctrl+C 停止。关机后需重启命令。

### 2. GitHub CLI 或已有的表格工具

要比较自己名下项目的克隆、浏览和 ZIP 下载，或同步生成汇报，请看[完整运营复盘](reporting.md)。以下快速方式仅用于公开项目的 Star 和 Fork。

让 agent 检查 `node --version` 和 `gh --version`。缺工具时可从 [Node.js](https://nodejs.org/) 和 [GitHub CLI](https://cli.github.com/) 安装。只在自己电脑的终端输入 `gh auth login`，按提示在浏览器里授权。用 `gh auth status` 确认当前账号。把下方 OWNER 换成公开用户名或组织名。

```sh
node scripts/wishboard.mjs build --github OWNER --out output/仓库.html
node scripts/wishboard.mjs watch --github OWNER --seconds 3600 --reuse output/仓库.html --out output/仓库.html
```

每次最多取 100 个公开仓库的名称、Star 和 Fork，得到当前快照。核对仓库数后按需要继续运行。没有授权可改用手动导出的表。

飞书、Google Sheets 或其他已授权的 CLI 可将所选列导出为本地 CSV，再使用第 1 种方式。没有现成连接器就用表格的下载功能，避免公开分享链接。脚本也接受标准输入，支持 JSON 对象数组或包含 rows、data、items 数组的对象。下面用本地数据演示。

```sh
cat examples/店铺经营.csv | node scripts/wishboard.mjs build --stdin csv --out output/管道.html
```

### 3. 本地 SQLite

让 agent 检查 `sqlite3 -help` 是否有 -readonly 和 -json，选择有读取权限的本地数据库和只含所需列的表或视图。脚本只执行只读查询。先用 inspect 检查，再按小时刷新。

```sh
node scripts/wishboard.mjs inspect --sqlite "/path/data.db" --table sales
node scripts/wishboard.mjs watch --sqlite "/path/data.db" --table sales --seconds 3600 --out output/销售.html
```

上述 watch 只会更新本地 HTML 文件。已经打开的页面请手动刷新。不会安装后台服务或发布数据。
