# 1.0.1 改编代码替换记录

这一版保留原有五个页面、白底蓝色外观、应用包名、用户数据结构和校园内容。早期涉及 7 个上游文件的 9 个本地实现已移出应用。当前代码中没有接入 My大工 的登录或课表模块，也没有加入截图导入。

## 代码在哪里

| 功能 | 新实现 | 怎样复核 |
| --- | --- | --- |
| 离线目录 | [catalog.ts](../packages/domain/src/catalog.ts) | 按内容版本建字符索引，标题、课程别名、校区说明和日期任务都能检索。用[查询回归](../packages/domain/test/search-contract.test.ts)对照旧版输出。 |
| 分词与简称 | [terms.ts](../packages/domain/src/terms.ts) | 短词按边界枚举，拒绝单字残片。显式登记的课程别名优先。[搜索用例](../packages/domain/test/query.test.ts)包含全角输入、跨字段和同名课程。 |
| 高亮和摘要 | [mark.ts](../packages/domain/src/mark.ts) | 对应旧版两个文件。为规范化后的字符保存原文位置，用布尔标记合并相邻或重叠范围。原文仍按 UTF-16 位置切片。 |
| 复习卡分享名称 | [fileLabel.ts](../apps/mobile/src/materials/fileLabel.ts) | 清理路径字符、设备名与控制字符，按 UTF-8 字节预算保留扩展名。[文件名测试](../apps/mobile/test/fileLabel.test.ts)包含中文、表情和非法输入。 |
| 北京时间 | [reminderTime.ts](../packages/domain/src/reminderTime.ts) | 用日期和用户选定的分钟计算当代中国标准时间。校方仅给日期时不生成具体截止时刻。见[跨日与闰日验证](../packages/domain/test/reminderTime.test.ts)。 |
| 内容审核 | [changes.ts](../packages/content/src/changes.ts) | 逐个消费旧 ID 对应的记录，新增与改动按新版顺序、撤下按旧版顺序输出。[审核用例](../packages/content/test/changes.test.ts)覆盖重复标识和只读输入。 |
| iOS 视图连接 | [StudyPage.ios.tsx](../apps/mobile/src/materials/StudyPage.ios.tsx) 和 [共享参数](../apps/mobile/src/materials/pageProps.ts) | 仅当客户端包含本地模块时启用。缺少模块或无法渲染时，[阅读页](../apps/mobile/src/materials/Pdf.tsx)切到同一张卡的离线图片。 |
| iOS 本地渲染 | [StudyPageModule.swift](../apps/mobile/modules/card-preview/ios/StudyPageModule.swift) 和 [本地 Pod 配置](../apps/mobile/modules/card-preview/ios/StudyPage.podspec) | Core Graphics 从应用 Documents 或 Caches 目录读取单页 PDF，限制渲染尺寸，用系统滚动视图处理缩放。切换文件后忽略更早的渲染结果。 |

## 本地复核方法

在解压后的项目根目录执行以下命令。首条只需要 Node.js。其余步骤需要按项目说明安装锁定的依赖。

```powershell
node scripts/independence.mjs
pnpm check
node --import tsx packages/domain/test/query-benchmark.ts
pnpm config:check
node scripts/licenses.mjs --check
```

- [文件核查结果](evidence/independence.json)记录旧文件和对应上游文件的 SHA-256、当前实现文件摘要及核查范围。[核查脚本](../scripts/independence.mjs)检查旧路径、文件指纹、运行时代码和依赖声明中的旧项目标记，验证当前入口与保留的开源声明。便携包复核无需旧源码。另在临时解压目录中分别加入旧标记、修改当前文件和恢复一个空的旧路径，三项检查均能报错。[对照结果](evidence/M4/independence-controls.json)还包含原始文件和恢复后的通过记录。
- 本机比对另外扫描了连续 32 个词法单元的重合片段。重合集中在公开的 `SearchHit` 返回类型声明，保持了调用端所需的字段和联合类型。历史比较需要原始旧版文件，便携包只提供当时的结果。此项检查不判断作品权属，也无法证明任何两个项目绝无相似表达。
- [只读预期数据](../packages/domain/test/search-contract.json)来自相同种子上的黑盒查询，保存 267 组输入的有序结果摘要，另存 1,000 条目录上 120 次查询的首项编号。测试核对类型、编号、排序和整条命中说明。若主动更换种子，这两项旧版对照会标记跳过，需要另行审核新内容。
- [电脑计时](evidence/domain-search-m4.json)区分查询和前十项高亮，另用[早期基线](evidence/domain-search-pc.json)核对首项标题与编号。设备端从输入到可见结果的时间在完整交付包的 A15 中单列。

## 仍使用的组件与验证边界

React Native、Expo、React Navigation、Lucide、字体及其余构建依赖继续使用，声明见[第三方清单](third-party.md)。校方公开来源和社区目录的权利归各自权利人。1.0.0 的原始说明与许可随历史版本保留，当前源码包不附该版本的代码。项目尚未指定整体开源许可。查看和派生仓库的权限见 [GitHub 仓库许可说明](https://docs.github.com/zh/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)。

Windows 上可以检查 Expo 自动链接与 iOS JavaScript 导出。原生 Swift 的编译、签名、缩放、分享与通知都需要 macOS 和 iOS 设备验证。没有接入学校私有接口。
