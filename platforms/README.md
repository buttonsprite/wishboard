# WorkBuddy 和豆包工作

对话能否读取 GitHub、是否支持上传技能和技能能否公开上架，取决于宿主。下面的 ZIP 用途不同。

## WorkBuddy

1. 下载 [wishboard-workbuddy.zip](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-workbuddy.zip)，无需解压。
2. 按 [WorkBuddy 技能指南](https://wb.tencentbuddy.com/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Skills-Market) 打开「专家·技能·连接器 → 技能 → 添加技能 → 上传技能」，选择 ZIP，检查权限和启用状态。
3. 新开一个任务，说「用 Wishboard 帮我做个数据看板」。附上可用于测试的表格和你选的模板。

这是本地导入包，含完整 CLI。生成文件需要宿主允许执行 Node.js 20+。如果所在环境不能运行脚本，可先在对话里选方案，再用[模板库](https://buttonsprite.github.io/wishboard/#start)选择样式，或使用宿主已有的交付工具。当前发布未经过 WorkBuddy 客户端导入实测，也未在 SkillHub 上架。

## 豆包工作

[下载豆包工作引导版](https://github.com/buttonsprite/wishboard/releases/latest/download/wishboard-doubao.zip) · [阅读引导文本](doubao/SKILL.md)

日常试用可以把[选择题说明](doubao/guide.md)与允许处理的表格一起交给助手。引导版使用宿主已有的表格、文档工具或已授权连接器。它不包含本机命令、GitHub 直连和后台任务，不依赖宿主运行 JavaScript。需要交互 HTML 时，把模板交给能运行通用包的助手。

ZIP 面向开发者评测，入口是根目录的 SKILL.md。包内提供模拟表格、风格预览、组件目录和图标。请按[豆包开放平台技能接入指南](https://open.doubao.com/document/doubao-developer-guide/skill-integration-guide)检查平台限制。公开上架还需要企业资质、评测材料和平台审核。这个版本尚未在开放平台提交或通过审核。

## 对照验收

| 试用问题 | 预期结果 |
|---|---|
| 帮我做个数据看板 | 已有资料按实际目标处理，只有链接时提供标明模拟数据的示例题 |
| 我想看渠道排名 | 展示同一份数据的不同风格小样并等待选择 |
| 看看两家门店谁的实付多 | 核对退款、合计和重复行，按门店比较 |
| 两行相同的订单只算一笔 | 示例四笔共 1,600 元，城南 1,100 元、城北 500 元 |
| 帮我写成发到群里的简报 | 生成可复制的文字，不直接发送 |
| 我选瑞士网格 | 示例体验中再问交付格式。已给过的偏好直接沿用 |
| 想每天都看 | 说明可用的更新方式和运行条件，未选择时不开启定时任务 |

本地检查包括包结构、模拟表、命令行输出、网页交互和无额外安装的解压运行，不能代替平台的客户端验收。
