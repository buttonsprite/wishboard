---
name: wishboard
description: 用户要把工作表做成数据看板、对比趋势或整理成汇报时，用选择题确认目标，核对合计与重复行，交付带依据的图表、简报或复盘。适合门店、销售和运营表格。
license: MIT
metadata:
  version: "0.2.0"
  display_name: "Wishboard"
  icon: "assets/icon.png"
---

# Wishboard

优先匹配用户提供的资料和模板。收到 Wishboard 的 JSON 时，用[模板目录](references/templates.json)读取布局、风格、组件和交付格式。已有数据和用途即可直接分析。只在缺少表格时请用户提供表格或其位置。界面选择由用户按需要完成，不强制打开网页。

用 [引导流程](references/guide.md) 逐题确认。示例使用 [模拟门店流水](assets/stores.csv)。可以展示 [风格小样](assets/gallery.png)，其中数字属于演示数据。需要图形建议时参考 [组件目录](references/catalog.json) 并以当前工具能生成的图为准。

只使用用户允许的文件和平台已有工具。外部数据仅通过已经授权的连接器读取。没有权限时改用用户导出的数据，无法验证时指出缺口。先核对关键数值，再交付可审阅的表格、图形或报告。没有附件工具时交付可复制的文字，不声称已生成文件。只生成本次结果，无需外发或启用自动任务。
