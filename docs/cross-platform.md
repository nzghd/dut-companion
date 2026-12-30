# 大工同行的多端使用与交付

## 该发给谁

| 使用者 | 建议交付 | 当前边界 |
| --- | --- | --- |
| 学院平台维护者 | 独立通知子页和公开索引服务 | 只接公开通知，示例平台可以联调，不依赖学院账号 |
| 电脑上先看效果的同学 | [单文件离线网页](https://github.com/nzghd/dut-companion/releases/latest/download/dut-companion-offline.html) | 用电脑浏览器双击打开。内置快照可用，在线辅导关闭 |
| 想在手机、平板、电脑使用的同学 | [网站部署包](https://github.com/nzghd/dut-companion/releases/latest/download/dut-companion-web.zip) | 解压后按包内 README 部署。浏览器记录按设备保存，首次加载需联网 |
| Android 用户 | [公开签名的 APK](https://github.com/nzghd/dut-companion/releases/latest/download/dut-companion-android.apk) | 1.3.0 公开版可直接更新，开发测试签名不同 |
| iPhone、iPad 原生测试人员 | [含 Xcode 工程的源码](https://github.com/nzghd/dut-companion/releases/latest/download/dut-companion-ios-source.zip)、Mac 和测试设备 | [构建、签名和验收单](ios.md)，尚未分发安装包 |

## 运行网页版

在仓库根目录执行以下命令，使用 Node.js 22.23.1 和 pnpm 11.25.0。

```sh
pnpm install --frozen-lockfile
pnpm web:build
pnpm web:preview
```

打开 [本机预览](http://127.0.0.1:18129/)。用 Ctrl+C 结束预览。此地址只在运行服务的电脑上可用。在 `artifacts/cross-platform/` 可找到本地体验文件和 `web/site/` 静态站点。将站点内的文件放到专用 HTTPS 域名的根目录或子目录，完整部署说明见[网页交付说明](../scripts/web/README.md)。在 iPhone 上可按 [Apple 的 Safari 操作说明](https://support.apple.com/zh-cn/guide/iphone/iphea86e5236/ios)选择“添加到主屏幕”。

首页、资料、成长、日历、我的使用同一份业务代码。手机上使用底部五栏，宽屏有侧栏和快捷入口。浏览器前进、后退只把层数和会话数字写入历史状态，搜索词和计划内容不会进入地址栏。刷新时从首页开始。设置、收藏、已保存计划、竞赛目录和已下载资料保存在当前浏览器。设备之间、不同浏览器之间及原生应用之间没有自动同步。请留意浏览器配额和清除网站数据带来的记录丢失。

## 离线、提醒与数据

- 等到“我的”显示“离线内容已就绪”后，可以停网重开相同网址。静态资源按本次构建的散列清单校验。只有本站列出的文件会被缓存。带查询参数的请求、提交请求、本地 PDF、学院接口、外部网站和 AI 请求均不加入离线缓存。新版本完整下载后，关闭所有旧窗口再打开即可切换。
- 资料库索引、校园通知快照、竞赛检索、本地 PDF 匹配、指南及个人计划可以离线使用。外部链接需要联网。独立网站不自动刷新学校通知，学院通知子页使用单独的索引服务。可选 AI 需在安全网页开启并逐次确认，服务商还须允许来自该网站的请求。
- 网页只记录提醒时间。保存计划后重新打开详情，点“导出日历文件”。按提醒时刻导出定时事项，有个人日期但无提醒时导出全天事项。两者都有时以提醒时刻为准。导出的 [iCalendar](https://www.rfc-editor.org/rfc/rfc5545.html) 文件含计划名称和时间，请在自己的系统日历确认导入和提醒设置。系统日历可能按其设置同步，后续在应用内改期、完成、删除不会修改已经导入的记录。
- 完整网页与学院子页分别部署。请不要将个人学习工具部署在与其他不受信任页面共用的来源下。学院平台只需按[通知接入说明](../scripts/notices/KIT.md)使用独立子页。

## 复核

首次测试先安装仓库锁定版本的浏览器运行时，随后从仓库根目录执行。

```sh
pnpm exec playwright-core install chromium firefox webkit
pnpm web:build
pnpm web:check
pnpm web:embed
pnpm notices:check
pnpm test:ui
```

- `web:check` 在 Chromium、WebKit、Firefox 的六种窗口中检查根目录与子目录部署、搜索、五栏导航、日历文件下载、浏览器返回和尺寸切换。停止每个测试的独立 HTTP 服务后再刷新，核对本地计划、资料、比赛和 PDF 识别。另测单文件打开和完整、失败两种更新。
- `web:embed` 启动本地示例宿主页和通知子页，验证搜索、查看双来源和返回，需本机 18861 与 18862 端口空闲。这两条命令的截图及结果在 `artifacts/cross-platform/proof/`。
- 单文件体验版支持浏览器后退与前进。双击打开文件，搜索“招聘”，进入通知列表后用浏览器返回，确认首页仍有搜索词。执行 `node scripts/ui-student-iteration.mjs` 可复测这条路径及其他[学生反馈场景](student-iteration.md)。多浏览器测试会依次运行。
- `notices:check` 和 `test:ui` 保留原有子页和应用回归。浏览器窗口模拟无法验证苹果设备上的签名、后台提醒、Vision 识别或实际安装体验。未对外部署网站。
