# 原创资料和 PDF

线性代数、操作系统、计算机网络与大学物理 A1 的概念讲解、问题、过程、自测和答案都在 [cards.json](../apps/mobile/src/materials/cards.json)。资料由项目独立撰写，供个人学习和分享，不代表学校大纲。外部教材、课件、历史目录、软件与试卷不包含在文件中。1.2 的[资料库与练习室](materials.md)另有经核对的目录、文件页面和 25 组离线练习。原站地址由内置索引提供，应用不按用户输入拼接下载链接。

| 主题 | 原创 PDF | 复习点 |
|---|---|---|
| 线性代数 | [linear.pdf](../apps/mobile/assets/cards/linear.pdf) | 消元、矛盾行和自由变量 |
| 操作系统 | [os.pdf](../apps/mobile/assets/cards/os.pdf) | 运行、阻塞、就绪与调度 |
| 计算机网络 | [net.pdf](../apps/mobile/assets/cards/net.pdf) | DNS、TCP、TLS 与 HTTP 的先后条件 |
| 大学物理 A1 | [physics.pdf](../apps/mobile/assets/cards/physics.pdf) | 光滑斜面、量纲与极限检查 |

文件由 Chromium 打印排版，内嵌 CJK 字体子集。每页有自测答案和来源声明。脚本检查文字与页脚间距、页数、文件长度，再用 Poppler 从 PDF 生成 PNG 供无渲染器时离线回看。文件字节嵌入随包 JSON，首次启动和预览不需要下载。Android 正式原生工程还包含 CardPreview 本地模块，使用 PdfRenderer 读取私有目录内的原件。iOS 的 StudyPage 模块用 Core Graphics 读取沙盒内的单页 PDF，交给 UIScrollView 缩放，另保留系统 Quick Look 打开入口。iOS 未经 Xcode 编译或设备实测。网页用于核对同页预览和导出，系统分享取决于当前环境。

保存时先写私有临时文件，比对长度和完整字节后再移到目标位置。应用内按稳定课程 ID 命名。系统分享将可读的中文名临时导出至缓存，删除下载时一并清除，已交给外部应用的副本由接收方管理。四份 PDF 的 FontName、长度和 SHA-256 见[核对表](evidence/card-files.json)。字体为 Noto Sans SC，参见 [Google Fonts 的 OFL](https://github.com/google/fonts/blob/main/ofl/notosanssc/OFL.txt) 和[随附许可](../third_party/noto-sans-sc/OFL.txt)。

## 维护

调整原创内容后从项目根执行以下命令。普通安装无需重新生成文件。生成机应装有开源中文字体 Noto Sans SC 或思源黑体，以及 pdftoppm。可用环境变量 PDFTOPPM 指向可执行文件。

```powershell
. ./scripts/env.ps1
node node_modules/playwright-core/cli.js install --only-shell chromium
node scripts/cards.mjs
pnpm test
```

重新生成后检查 assets/cards 内四张渲染图和真实 PDF，同时更新文件包。脚本依靠 Chromium 的生成时间，内容相同时文件散列仍可能变化。增加新的课程需同步维护 cards.json、分享标题、PDF 预览索引、Android 与 iOS 模块中的私有文件名单。未获得授权的第三方文件请勿加入。
