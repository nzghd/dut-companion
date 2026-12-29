# 在 Mac 上构建并真机测试

从 [1.3.0 发布页下载含 Xcode 工程的源码](https://github.com/nzghd/dut-companion/releases/download/v1.3.0/dut-companion-ios-source.zip)，解压后进入能看到 `pnpm-workspace.yaml` 的目录。该包包含 `apps/mobile/ios/app.xcodeproj`，版本为 1.3.0，构建号为 5。GitHub 自动生成的 Source code 压缩包不含预生成的 iOS 工程。两种源码都按下文准备依赖，均不含签名、Pods 或可直接安装的 IPA。

大工同行的 Android、iPhone、iPad 和网页版共用 React Native、Expo 与 TypeScript 业务代码。iOS 的复习卡缩放和 PDF 目录导入使用本地 Swift 模块，后者通过 PDFKit 读取文字，遇到扫描页时调用 Vision。请构建本项目自己的客户端，Expo Go 无法验证这两个模块。

## 当前进度

| 检查 | 结果 |
| --- | --- |
| 生成 Xcode 工程 | 已在 Linux 环境用锁定版本的 Expo 生成，方案和目标均为 `app` |
| 工程解析 | 已核对 iOS 16.4、iPhone/iPad、横竖屏、图标、Debug/Release、Podfile、启动入口及权限配置 |
| 原生模块与应用代码 | 已核对 20 个 Apple 模块、两个自有 Swift 模块的链接配置，已导出 iOS Hermes 代码包 |
| CocoaPods、编译、签名与安装 | 需要 Mac 和 Xcode，尚未验证 |
| iOS、iPadOS 真机及 TestFlight | 尚未验证，未发布 IPA |

WebKit 的手机窗口属于网页测试，无法证明 iOS 原生应用已经运行。

## 从一份干净源码开始

准备带完整 Xcode 和 iOS 模拟器运行时的 Mac，以及 CocoaPods、Node.js 22.23.1、pnpm 11.25.0。首次打开 Xcode，按提示完成组件安装。在含有 `pnpm-workspace.yaml` 的仓库根目录执行以下命令。首次安装依赖需要网络。

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm ios:prepare
pnpm ios:simulator
pnpm ios:open
```

- `ios:prepare` 先检查 Expo 配置和模块，生成合成测试 PDF。缺少 `apps/mobile/ios/` 时才运行预构建。已有目录会原样保留。随后安装 Pods，核对锁定的 PDF、通知和数据库组件并列出工作区方案。
- `ios:simulator` 使用 Release 配置构建模拟器专用的 `.work/ios-derived/Build/Products/Release-iphonesimulator/app.app`，检查其内置 JS。该命令只编译，不会自动启动设备。可在 Xcode 选一个已安装的模拟器运行。
- `ios:open` 打开 `apps/mobile/ios/app.xcworkspace`。安装依赖完成后应打开这个工作区。单独的 `app.xcodeproj` 不包含 Pods。
- `ios:generate` 只生成或检查工程，`ios:check` 核对已有工程。直接从 GitHub 获取源码时，生成目录按 [Expo 原生工程管理方式](https://docs.expo.dev/workflow/continuous-native-generation/) 排除，模板、原生模块、配置和生成命令随源码管理。拿到含 Xcode 工程的本地交付包也应执行安装和准备步骤。
- 脚本不会执行 `prebuild --clean`。如果修改了原生配置，请先保留本地改动，再在新的源码目录生成。Windows 上可运行 `pnpm config:check`、`pnpm export:native`，有现成 iOS 工程也可运行 `pnpm ios:check`。

## 在自己的 iPhone 或 iPad 上试用

1. 用数据线连接测试设备，允许配对并在 Xcode 选择这台设备。按系统要求在“设置 → 隐私与安全性”中打开[开发者模式](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device)。
2. 只在 Xcode 本机登录 Apple Account。在 `app` 目标的 Signing & Capabilities 启用自动签名，选择自己的 Team。若默认标识符已被占用，可在本机 Xcode 中为试装改用自己的唯一 Bundle Identifier，直接在 Xcode 内运行。工程核验脚本要求标识符与仓库配置一致。个人团队有测试期限和设备限制，见 [Apple 开发者账户说明](https://developer.apple.com/help/account/basics/about-your-developer-account/)。
3. 在 Xcode 的 Edit Scheme 中将 Run 的 Build Configuration 切到 Release，运行并打开应用。若保留了默认标识符且签名已就绪，也可以在根目录运行 `pnpm ios:device`，根据提示选择实体设备。该命令使用 [Expo 本机编译](https://docs.expo.dev/guides/local-app-development/) 并关闭 Metro 开发服务器。
4. 断开 Mac，在飞行模式下完全退出再打开，核对下表。请在测试设备上使用虚构资料。设备编号、账号、证书、描述文件和密钥都留在本地。真机试装与公开分发是两个步骤。

## 验收单

记录设备型号、系统、应用版本和 Git 提交。iPhone 和 iPad 分别执行，未测项留空。使用 `pnpm ios:sample` 可重新生成 `artifacts/cross-platform/ios/sample-contest.pdf`。把它放入测试设备的“文件”中，文件只含合成英文示例。

| 操作 | 预期结果 | iPhone | iPad |
| --- | --- | --- | --- |
| 首次离线打开，设置凌水校区，重启 | 首页可用，校区保留，无校园登录要求 | 待测 | 待测 |
| 切换五个栏目，打开二级页后返回，旋转设备并尝试分屏 | 当前栏目和搜索词保留，按钮避开安全区，宽屏使用侧栏 | 待测 | 待测 |
| 在资料库搜“IP计算”，打开原创 PDF，放大、缩小和分享 | 有匹配项，复习卡可以阅读，分享走系统面板 | 待测 | 待测 |
| 练习室导入本地课件，选两页文字，遮住原文，再改写 | 选段的页码正确，退出练习室后不保留本次资料 | 待测 | 待测 |
| 从相册选择一张合成题图，手动校正一行文字 | 能放大原图、核对选段和直接练题，未主动发送时无模型请求 | 待测 | 待测 |
| 在真机试用拍照，分别取消、拒绝权限和允许拍照 | 相机用途说明可见，取消与拒绝后可换其他方式，允许后可核对识别文字 | 待测 | 待测 |
| 在找比赛中选择 PDF，先取消再导入示例 | 取消后仍可操作，识别到 MCM/ICM，显示一个关联项，保存前可核对 | 待测 | 待测 |
| 用自制扫描页测试识别，再取消或导入错误文件 | 可取消，无死锁，错误有提示，目录保持原状 | 待测 | 待测 |
| 新建仅含五分钟后提醒的计划，首次拒绝权限 | 计划仍在首页及日历，提示没有系统提醒 | 待测 | 待测 |
| 允许通知，另建提醒后锁屏，点击提醒，再测试完成及删除 | 打开对应计划，完成或删除后不再收到旧提醒 | 待测 | 待测 |
| 断网搜索通知，再联网点开官网 | 内置快照可读，外链由用户主动打开，校方原文可核对 | 待测 | 待测 |
| 停留在 AI 发送确认页后取消 | 不发请求，重新启动不保留密钥 | 待测 | 待测 |
| 验证深色、大字和 VoiceOver，再清除合成数据 | 主要操作可达，清除后重新启动不恢复测试记录 | 待测 | 待测 |
