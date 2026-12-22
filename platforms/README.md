# 在 WorkBuddy 和豆包工作使用 Wishboard

给助手一份有权处理的 Excel、CSV 或 JSON，直接说“看这周什么变化最大，给我一份周报”。用自己的数据时无需访问模板网站。演示时可先选模拟店铺的问题，再看四张小样，最后选交付格式。

## WorkBuddy 与 SkillHub

下载 [WorkBuddy 技能包](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-workbuddy.zip)。在 WorkBuddy 的技能管理中选择「添加技能 → 上传技能」，导入 ZIP 并确认启用。在新任务中测试。入口位置参见 [WorkBuddy 技能说明](https://wb.tencentbuddy.com/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Skills-Market)。

包中有命令、示例数据、四组本地图和离线页面。宿主能运行 Node.js 20+ 时，无需全局安装 CLI。用当前任务工作目录保存文件。若环境没有执行权限或找不到 Node，请先检查运行环境，不能声称已经生成交互文件。

在装有腾讯 SkillHub CLI 的开发环境中，可运行以下本地预检。预检不上传文件，也不等于通过平台审核。

```sh
skillhub publish release/wishboard-workbuddy.zip --dry-run --json
```

## 豆包电脑版

[标准插件包](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-doubao-plugin.zip) 提供一个业务 Skill 和一个 CLI 连接器。安装阶段通过 npm 从本项目的 GitHub Release 取得固定版本。使用前检查客户端权限和 Node.js 20+。本地表格计算不需要 Wishboard 账号或业务令牌。只需要平台现有工具和演示说明时，可以使用[独立引导版](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-doubao.zip)，此包不包含连接器。

开发者在单独的空目录解压标准插件包，并将 [project.json](doubao/plugin/project.json) 放到解压根目录。使用 [Doubao Dev CLI](https://open.doubao.com/document/plugin-docs-center/build/prepare-dev-env-dbx-cli) 核对工程。开发工具与运行报表的 wishboard 命令用途不同。

```sh
dbx config list --json
```

此工程面向商店，未预填任何个人账号或线上资源 ID。实际安装、试用和提审需要平台账号及相应权限，具体以上线版本及平台审核结果为准。若无法联网安装，可使用已经核准安装的版本或独立引导版，不要绕过平台授权。

## 核对交付

| 提问 | 应见结果 |
|---|---|
| 用模拟店铺看商品退款，选晨报风格并给三份成品 | 退款总额 7,552 元，轻量防风外套 1,692 元 |
| 这款外套哪个渠道少退的钱最多，哪个降幅最大 | 连续两个 30 天中，天猫少退 548 元，抖音下降 60.9% |
| 改为本月和上个月同期 | 同一商品 12 月 1–14 日京东最高，为 324 元，天猫较 11 月同期下降 65.3% |
| 发给只看总数的同事 | 提供汇总网页，检查收件范围，不自动发送 |
| 这周只有新增明细，接着更新 | 核对唯一键或日期覆盖后再追加，沿用已确认设置 |

[使用说明](https://buttonsprite.github.io/wishboard/cli.html) · [评测报告](https://buttonsprite.github.io/wishboard/evaluation.html) · [隐私说明](https://buttonsprite.github.io/wishboard/privacy.html)
