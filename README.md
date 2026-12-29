# 大工同行

学生维护的非官方校园工具　·　[源码许可 MITNC-1.0](LICENSE)　·　[授权范围](#代码和授权)

**[下载安卓版 APK（约 78 MB）](https://github.com/nzghd/dut-companion/releases/latest/download/dut-companion-android.apk)**　·　[版本说明与文件校验](https://github.com/nzghd/dut-companion/releases/latest)

Android 7.0 及以上。用手机浏览器下载并打开 `dut-companion-android.apk`。如果微信没有开始下载，可在右上角选择用系统浏览器打开。iPhone 暂无安装包。

> 首次公开版采用项目专用签名，无法直接覆盖早期内部测试包。卸载旧包会清除本地计划、收藏等记录，请先留存重要内容。

大连理工大学学生维护的非官方校园工具。可以查资料、做练习、按学院目录找比赛，也能把公开通知加入个人计划。无需校园账号即可使用本地功能。登录、报名和缴费在学校或主办方原站完成。项目未接入 i大工的个人课表、成绩或校园卡。

## 手机、平板和电脑

| 使用方式 | 怎样打开 |
| --- | --- |
| 浏览器体验 | 在根目录安装依赖后运行 `pnpm web:build`、`pnpm web:preview`，打开[本机网页](http://127.0.0.1:18129/)。部署后的 HTTPS 网址可以在不同设备访问 |
| 单文件离线体验 | 构建后用电脑浏览器直接打开 `artifacts/cross-platform/大工同行_离线体验.html` |
| 学院通知子页 | 单独部署[通知中心](scripts/notices/KIT.md)，可以嵌入已有平台 |
| iPhone 和 iPad 原生测试 | 在 Mac 安装依赖后运行 `pnpm ios:prepare`、`pnpm ios:open`，用本机 Xcode 进行签名和试装 |

手机保留底部五栏，宽屏使用侧栏和双栏首页。网页版支持资料检索、计划、校园通知快照和本地 PDF 识别。联网首次加载后，“我的”会显示离线准备状态。网页版不会弹出系统提醒，已保存的计划可导出日历文件。记录保存在使用中的设备和浏览器内，不跨端同步。

[网页部署与验证](docs/cross-platform.md) · [iOS 真机测试清单](docs/ios.md)。本分支尚未部署公网网站或发布 iOS 安装包。顶部下载链接指向已发布的安卓版本。

## 练习室与 AI 辅导

从「资料 → 练习室」进入，选一道题，先写出你能确定的第一步。下面的新增功能在主分支中，已发布的安卓 1.2.0 安装包仍是早期版本。

- **自己带题**　点「用自己的题练」，粘贴题目，可选填参考解析。分行写下思路，保留一版再改，就能对照两次作答。离开练习页会清空草稿。
- **按卡点练习**　25 组内置练习支持逐步提示。线性代数、条件概率、IP 子网、SQL 分组和水平受力另有离线变式，可核对部分算式和解释。结果仅供自查，不能当作成绩。
- **可选 AI 辅导**　默认关闭。使用自己的密钥时，每次先核对接收方、题目和作答，点「确认发送一次」才会发出。服务商可能收费。单文件离线版禁用联网辅导。

[练习步骤、发送范围与测试方法](docs/materials.md)

## 计划、找比赛和学习进度

本分支包含以下修复。顶部下载链接指向最近的公开发行版。

- **计划**　同一天的定时待办按时间先后排列。只设提醒时，首页和日历按提醒当天显示，采用北京时间。若另外填写了个人日期，仍按个人日期安排。提前提醒不改变原定日期。
- **找比赛**　程序设计校赛会根据已知校区、入学年级和报名时刻进入“报名候选”或“7 天内截止”。未选择校区或年级时可以先看待核对的校赛，补齐偏好后自动更新结果。学生身份、报名结果和认定条件仍需核对校方原文。搜索 ACM 会保留英文单词的边界。
- **资料**　首页、资料页和资料库都能搜“IP计算”“高数期末”“线代速成”。找不到历年真题时，会明确标出可替代的同课复习资料，保留你选的来源和收藏条件。
- **指南**　首次推荐参考入学年级。首页、指南列表和详情使用同一个续读步骤。完成自查时可选择是否同时完成关联计划。选择完成计划会取消该计划的提醒。

安装依赖后，运行 `pnpm check` 检查数据、类型和自动测试。运行 `pnpm test:ui` 验证完整交互。单独复测这些场景可先运行 `pnpm export:web`，再运行 `node scripts/ui-student-review.mjs`。测试脚本需要本机 Chromium 浏览器。

## 校园通知

从首页铃铛或校园服务进入。可查教务、竞赛、奖助及院系消息，按校区和关键词筛选，关注栏目或把事项加入个人计划。内置索引可离线用，安卓联网更新默认关闭。实际办理以原站为准。

本分支还提供可嵌入的独立网页。安装依赖后运行 `pnpm notices:build` 和 `node artifacts/notice-center/kit/server.mjs --demo`，在浏览器访问[本机示例](http://127.0.0.1:18861/)。[收录范围、验证方法与更新规则](docs/notices.md) · [子页接入说明](scripts/notices/KIT.md)。上方公开版下载暂未包含此功能。

## 校园蓝界面预览

本分支包含新版界面。上方安装包仍指向最近发布的版本，预览这些改动请按下方说明从源码运行。

![新版首页、资料、成长指南、日历和我的](docs/images/campus-blue.png)

- 首页可选校区，查看本周安排，打开最近读过的资料。五个页头分别展示主楼、图书馆、林荫道、跨海大桥和纸船。
- 在资料库搜索“IP”，选好来源后切换“主题”和“条目”。进入分组再返回，关键词和筛选仍保留。
- 手机输入时底栏自动收起。收起键盘或从详情页返回后，可以继续刚才的操作。
- 随堂练习支持展开解析。AI 仍然默认关闭，使用自己的密钥时，每一条请求都能在发送前查看和取消。

![资料库、随堂练习、发送前确认、找比赛与新建计划](docs/images/campus-details.png)

图为网页运行截图，使用示例计划和进度。学生首次打开时看到的是自己的本地记录。页头使用项目提供的校园插画，图中的校历、计划和课程由应用渲染。网页预览不投递系统提醒。

## 1.2.0 · 资料库与练习室

从底部的 **资料** 进入，也可以直接在首页搜索。

| 想做的事 | 在应用里试一试 |
| --- | --- |
| 找一份讲义或练习 | 搜「计网 IP」，打开 IP 地址计算，查看软件学院历史目录、原始路径和同课练习。 |
| 找校方材料 | 点「校方资料」，搜「实验报告」或「大物 A1」。需要教材时，搜「图书馆」查看馆藏与电子资源入口。 |
| 看课或离线复习 | 点「公开课」找大工课程。点「练习室」先做例题，再看解析、做自测。收藏的题可从练习室再次打开。 |
| 用自己的 API 练习 | 「练习室 → AI 辅导」里设置服务商和密钥。作答后选提示一步、检查思路或换题练习，核对预览后点「确认发送一次」。 |

**25 个主题，138 条学习资料。** 截至 2026 年 12 月 28 日，包含 24 个社区目录、63 个文件页面、9 个校方页面、17 个开放课程或教材页面、25 组原创例题与自测。原有 [4 份 PDF 复习卡](docs/cards.md) 单独保留。学生社区 [libdlut](https://github.com/libdlut/libdlut) 和 [ssdut](https://github.com/zhg1997/ssdut) 仅提供原站链接。历史资料请核对任课教师、教材版本与使用许可。

![资料入口、按主题查找和 GitHub 文件来源](docs/images/materials.png)

**AI 辅导默认关闭。** Android 1.2 增加联网权限。内置 DeepSeek、阿里云百炼北京区和自定义 HTTPS Chat Completions 接口配置，仓库不提供密钥。密钥只保留在当前会话内存中，移动端切到后台会清除。每次确认后直连所选服务商，可能产生费用。校内账号、原 PDF、计划和收藏不会自动附带。单文件离线预览禁用 AI 联网。

![练习室、离线练习和默认关闭的 AI 辅导](docs/images/practice.png)

[来源及访问条件、练习说明、接口配置和测试范围](docs/materials.md) · [逐条核对记录](docs/material-sources.json) · [搭建并运行](#本地启动)

## 校园工具

[数据来源与校务对接](docs/integration.md) · [基础包的 23 个来源](packages/content/SOURCES.md) · [本地存储](docs/storage.md) · [第三方许可](docs/third-party.md)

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
- 运行 `pnpm export:web` 后，可以执行 `node scripts/ui-campus.mjs` 生成十个界面的示例截图，或执行 `node scripts/ui-shelf-navigation.mjs` 单独验证资料库的搜索与返回。
- 使用 `node node_modules/playwright-core/cli.js install --only-shell chromium` 准备浏览器，再运行 `pnpm test:ui`。浏览器回归覆盖原有功能、资料库和 AI 练习流程，AI 场景使用测试响应，不需要付费密钥。`node --import tsx scripts/audit-materials.cjs` 可离线比对资料清单。生成本地预览后可以执行 `node scripts/preview-test.mjs`。运行 `node --import tsx scripts/school-guide.cjs --check` 和 `node scripts/guide-test.mjs` 可复核演示数据及窄屏交互。
- Windows 本地 Android 测试需要完整 JDK 17、Android SDK（平台 36、37.0，Build Tools 36.0.0、37.0.0，NDK 27.1.12297006，CMake 3.31.6）。设置好 `JAVA_HOME` 与 `ANDROID_HOME`，在 PowerShell 7 执行 `& ./scripts/build-android.ps1 -Target release` 和 `& ./scripts/verify-apk.ps1`。第一次构建需要联网。请从干净的源码目录生成原生工程，避免沿用 1.1 版移除联网权限的 Android 清单。本地构建脚本输出的 APK 使用 Expo 模板测试签名，仅用于开发验收。GitHub Releases 上的 APK 使用项目专用签名，签名密钥不随源码分发。
- iOS 最低目标为 16.4。在 Mac 上运行 `pnpm ios:prepare`，再按[真机测试说明](docs/ios.md)编译和签名。Xcode 工程已生成并解析，双平台 JS 已导出，iOS 编译和设备行为尚未验证。

## 代码和授权

- 自 1.0.1 起，原先改编的 9 个文件均已退出应用。新版自行实现离线搜索与高亮、导出名称、北京时间、内容包比较和 iOS 复习卡预览。详见[替换记录](docs/independence.md)和[依赖声明](docs/third-party.md)。可用 `node scripts/independence.mjs` 核查当前文件。
- 本项目有权授权的原创代码采用 [MIT + NO CLAUDE 1.0](LICENSE)（`LicenseRef-MITNC-1.0`）。这是源码可见许可，含特定主体排除条款，不属于标准 MIT 或 OSI 认可的开源许可。
- 未被排除的使用者可以修改、再分发和商用。分发时请保留版权、许可声明和第 2 条，衍生作品继续受第 2 条约束。第 2 条排除 Anthropic 及条款所列的关联方、代理和系统。独立使用者可为自己的非 Anthropic 目的选择工具，工具提供方不会因此获得保留代码或用于训练等权利。具体范围以[许可原文](LICENSE)为准。
- 第三方组件、字体、图标及上游赛事资料保留各自的许可和署名，详见[第三方声明](docs/third-party.md)和[赛事来源声明](third_party/ai-contest-hub/NOTICE)。校园插画、课件、复习卡、公开通知及链接内容不在本项目代码授权范围内。此许可不授予校务系统访问权。
- 提交前检查变更。不要纳入账号、会话、授权文件、签名密钥、本地数据库、测评日志、同学的信息或未经允许分发的材料。
