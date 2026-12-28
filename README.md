# 大工同行

大连理工大学学生维护的非官方校园工具。可以离线查课程和指南、把公开通知加入计划、收藏资料并保存原创 PDF。登录、报名和缴费均在学校或主办方原站办理。本项目与 i大工独立，未获学校官方客户端身份，未接入个人课表、成绩或校园卡。

![大工同行 Android 模拟器的五个页面](docs/evidence/M4/screens-light.png)

想先看看效果，可以[放大查看五个页面](docs/evidence/M4/screens-light.png)，也可以直接打开[线性代数复习卡](apps/mobile/assets/cards/linear.pdf)或[浏览全部四张卡片](docs/cards.md)。这些内容无需校园账号。要体验搜索、收藏和个人计划，请按下面的步骤在本机运行。

[数据来源与接入说明](docs/integration.md) · [基础包的 23 个来源](packages/content/SOURCES.md) · [本地存储](docs/storage.md) · [复习卡](docs/cards.md) · [第三方许可](docs/third-party.md)

## 1.1.0 · 按学院目录找比赛

**首页 → 找比赛 → 按 PDF 找比赛**。可导入本机推免或奖学金竞赛目录，校对比赛名称、级别和证书日期，再看对应赛题、往年通知与原文页码。没有 PDF 也能粘贴名称或直接搜索。详见[用法、规则摘要与验证结果](docs/competitions.md)。

[赛事索引](apps/mobile/src/competitions/catalogue.json)收录 274 条公开赛事与赛题，其中 22 条带补充核验记录。另整理 15 份[大工校方通知参考](apps/mobile/src/competitions/school.ts)。以 2026 年 12 月 26 日的赛事快照为基础，报名状态按北京时间判断，赛季变化须核对原站。名称关联只帮助检索，是否符合推免或奖学金要求仍由学院认定。

![找比赛、交叉筛选与目录依据。演示采用虚构名单](docs/images/contests.png)

## 本地启动

使用 Node.js 22.23.1 和 pnpm 11.25.0 验证。在仓库根目录执行。Windows 使用 PowerShell 7 时可先运行 `. ./scripts/env.ps1`，将临时文件和开发缓存放在项目的 `.work/` 目录。

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm config:check
pnpm content:official
pnpm web
```

搜索「线代」可查看并收藏原创卡。搜索「美赛」可核对校区与两项截止动作。应用使用当前北京时间，历史内容会归档。在本地打开 [数据接入演示](docs/数据如何接入.html) 可独立切换示例日期，无需修改系统时间。

## 构建与测试

- `pnpm export:web` 后执行 `node scripts/preview.mjs`，在 `artifacts/` 生成可直接打开的白底蓝色 HTML。该文件首次打开默认浅色，正常 Web 和原生端默认跟随系统。本地记录按设备和浏览器分开。
- `pnpm check` 运行种子复核、内容构建、类型检查和自动测试。`pnpm content:official` 离线检查上次的校方网页核验结果。维护者在遵守原站访问要求的前提下可用 `pnpm content:official --online` 重查登记的公开页面。候选内容须人工复核，详见[维护说明](docs/content.md)。
- 使用 `node node_modules/playwright-core/cli.js install --only-shell chromium` 准备浏览器，再运行 `pnpm test:ui`。生成本地预览后可以执行 `node scripts/preview-test.mjs`。运行 `node --import tsx scripts/school-guide.cjs --check` 和 `node scripts/guide-test.mjs` 可复核演示数据及窄屏交互。
- Windows 本地 Android 测试需要完整 JDK 17、Android SDK（平台 36、37.0，Build Tools 36.0.0、37.0.0，NDK 27.1.12297006，CMake 3.31.6）。设置好 `JAVA_HOME` 与 `ANDROID_HOME`，在 PowerShell 7 执行 `& ./scripts/build-android.ps1 -Target release` 和 `& ./scripts/verify-apk.ps1`。第一次构建需要联网。Release 使用 Expo 模板测试签名，不能作为正式发布签名。
- iOS 需 macOS、Xcode、CocoaPods 及至少 iOS 16.4。在 Mac 上依次执行 `pnpm --filter @dut/mobile exec expo prebuild --platform ios --no-install`、`(cd apps/mobile/ios && pod install)`、`pnpm --filter @dut/mobile exec expo run:ios --configuration Release`。Windows 上已检查配置和双平台 JS 导出，未验证 iOS 编译、安装或设备行为。原生 PDF 模块需要自编译客户端。

## 代码和授权

- 自 1.0.1 起，原先改编的 9 个文件均已退出应用。新版自行实现离线搜索与高亮、导出名称、北京时间、内容包比较和 iOS 复习卡预览。详见[替换记录](docs/independence.md)和[依赖声明](docs/third-party.md)。可用 `node scripts/independence.mjs` 核查当前文件。
- 本仓库没有为所有原创代码统一指定对外许可。原作者保留相应权利。第三方代码、字体、图标和链接内容各依其许可。此仓库不授予校务系统权限。
- 提交前检查变更。不要纳入账号、会话、授权文件、签名密钥、本地数据库、测评日志、同学的信息或未经允许分发的材料。
