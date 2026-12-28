# 内容维护与数据字典

[来源登记表](../packages/content/SOURCES.md) 列出 23 个公开入口、发布方、适用说明、核对日与打开方式。登记日期沿用本次交付的[原始种子](../packages/content/dut-campus.seed.json)，仅表示编辑核对记录。此包不提供实时订阅，没有校务权限，也没有验证登录后的业务。

个人记录和迁移见[存储说明](storage.md)。原创材料单独保存在[课程卡数据](../apps/mobile/src/materials/cards.json)，生成和检查 PDF 见[课卡说明](cards.md)。

## 核对校方原文

[接入说明](integration.md)和[可切换校区及日期的离线演示](数据如何接入.html)区分公开信息、个人安排和需要学校授权的业务。运行 `pnpm content:official` 可离线复查[已审报告](evidence/official/verified.json)与[校历图表记录](evidence/official/calendar-review.json)。该命令会比对原种子 SHA-256，检查登记的页面、比赛字段、假期边界和第 7 节示例。

需要联网复查时，维护者手动运行 `pnpm content:official --online`。该命令逐一访问已核准的公开页面，新报告只写入 `.work/official-sources/`，不覆盖已审记录。专栏条目只是备选线索。复核发布单位、日期、资格、修订通知和公开范围后再决定是否录入。修改种子或名单后，必须重新核查相关记录才可沿用本批次证明。应用运行时不执行上述联网工具。

## 修改和复核一条内容

1. **投稿人**在版本控制分支中修改 UTF-8 种子。写清公开出处、适用人群、校区、原文日期、编辑摘要和需要用户执行的动作。正文只作文本或索引。不要提交账号、私信截图、密钥、个性化地址或未授权文件。
2. **第二位同学**对照原文检查发布方、适用条件、日期、附件版本、撤回公告与授权。对同名课程核对学院、学期和教学班，保留不同来源目录。对推免分开核对本院推荐资格与目标院校接收条件。无法确定的日期不生成截止动作。核准后更新对应 `checkedAt`，并设置整包 `asOf`。
3. **维护人**在项目根运行下列命令。Windows PowerShell 可先执行 `. ./scripts/env.ps1` 隔离缓存。项目依赖按 README 安装。检查失败时按条目 ID 和字段路径修正，例如 `[start-2] guides[0].steps[1].sourceIds[0]` 表示入学指南第二步的首个来源引用错误。

```sh
pnpm content:check
pnpm content:build
pnpm test
pnpm typecheck
```

4. **提交前**可先用 `pnpm content:diff ./候选版本.json` 与当前内置种子对比，或用第二个参数指定旧版本。两边均先校验，再列出新增、变更字段、撤下 ID 和待确认日期。命令只读，输出不写个人库。`step-` 前缀专供指南步骤生成的个人任务，不能用作官方截止事项 ID。审阅种子变更、自动生成的来源表和相关回归结果。校验其他候选文件可运行 `pnpm content:check ./相对路径/候选.json`，该命令只读。`content:build` 校验后生成 `packages/content/dist/campus-v1-日期.json` 和 `packages/content/SOURCES.md`。两者均可重新生成。应用从包内 JSON 读取数据，发布内容需重新构建应用。编辑记录与上一可用版本应由团队在版本控制中保留。

## 内容字段

`schemaVersion` 是格式版本，`asOf` 是内容核对批次。以下字段以 [Zod 校验器](../packages/content/src/schema.ts) 和 [领域类型](../packages/domain/src/model.ts) 为准。未声明的字段会被拒绝。所有日期均为实际存在的 `YYYY-MM-DD` 自然日，时区为 `Asia/Shanghai`。

| 对象 | 字段和类型 | 含义与约束 |
| --- | --- | --- |
| 根 | `schemaVersion: 1`、`asOf: string`、`locale: "zh-CN"`、`timeZone`、`usage: string` | 未知格式禁止覆盖上一可用包。核对批次不早于各条核对日。 |
| 根 | `campusLabels: Record<Campus, string>` | `lingshui` 凌水、`kaifaqu` 开发区、`panjin` 盘锦、`unknown` 未选或其他。未选仅用于偏好和显示。 |
| 来源、指南、步骤、课程、动作 | `id: string` | 全包唯一且稳定。英文字母或数字开头，允许下划线、连字符，最多 80 位。改标题沿用原 ID，换对象使用新 ID。 |
| `sources[]` | `title`、`publisher`、`url`、`kind`、`category`、`keywords: string[]` | 来源分 `official` 与 `community`。类别可为 guide、entry、service、calendar、resource、policy、notice、community。检索关键词只影响查找。 |
| 来源 | `note`、`scopeNote`、`checkedAt`、可选 `publishedOn` | 编辑摘要、适用说明、登记核对日和原文发布日分别展示。缺发布日期时不以核对日替代。 |
| 来源 | `openMode`、`evidence`、可选 `referenceUrl` | 公开页标 `publicPage`。校方列出的入口标 `officialReference`，须附校方出处。公开介绍页可用 `browserSheet`，受限业务用 `systemBrowser`。 |
| 来源 | 可选 `campuses`、`separateNotice`、`facultyScope`、`historicalExample` | 两个校区数组不交叉。学院用稳定 ID，例如 `future-ai`。历史示例和另行通知不派发原日期。 |
| 来源 | 可选 `cohort`、`admissionYear`、`eventYear`，均为整数 | 分别为入学年级、招生年度、赛事年份。只用入学年级与个人年级比较。 |
| `guides[]` | `title`、`kind: "editorial"`、`keywords`、`steps[]` | 7 条编辑指南。每步含独立 `id`、`task`、`hint` 和非空 `sourceIds[]`。可从 21 个步骤回到对应来源。 |
| `courses[]` | `title`、`aliases`、`exercise`、`sourceFolders[]` | 4 个课程主题。别名用于检索。目录项含 `sourceId` 和单级 `folder`，可复制目录名，或按课程、来源、路径三者精确匹配后打开[资料库](materials.md)中登记的原始目录。禁止按用户输入拼下载链接。 |
| `deadlines[]` | `sourceId`、`title`、`deadlineDate`、`precision: "date"`、`timeZone` | 每个动作独立继承来源范围。报名与缴费为两个 ID。学校只给日期时不补时刻，用户指定的 `remindAt` 单独保存在本地。 |
| `calendar` | `sourceId`、`academicYear`、`timeZone`、`note` | 连续两年的学年标签，局部范围和说明随种子提供。 |
| 校历 | `windows[]`、`breaks[]`、`period7Example` | 学期含 `term`、`week1Monday`、`through`。假期含 `name`、`from`、`through`。含首尾日，区间不重叠。第 7 节样例按已选校区提供一对 HH:mm。 |

## 适用判断与归档

- 先检查校区、另行通知、入学年级和学院的明确不符，再检查历史示例与过期。缺少必要偏好或原文未说明范围时先提示核对。按北京时间在截止日内保留“今日截止，具体时间见原文”，次日保留历史检索，停止主动建议。仍可新建无官方日期的个人复核事项。
- 用同一来源下稳定的动作 ID 去重。保持已建任务的原题、来源和日期快照。来源日期更新需要本人确认后调整。来源撤下后停用跳转，保留个人任务。手录事项允许同名。
- 学期以已核对的周一为起点，按自然日差整除 7 加 1。先显示假期。区间外显示“校历待更新”。只提供第 7 节示例，不能据此推算其余课程。
- 搜索按 NFKC、空格和大小写归一化，优先精确课程名和别名。竞赛同义词扩大匹配范围，具体赛事仅在已有对应标签时扩展。检索命中不表明资格或教学班一致。更新后使用校验生成的新对象，避免复用旧索引。

## 链接、版权与撤下

[主机名单](../packages/domain/src/urls.ts) 独立于内容包。新域名由维护人复核主体和用途，改名单并补测试后才能使用。软件授权、校园网条件与登录限制请到校方核对。首版仅允许已审核的静态 HTTPS 地址，禁止凭据、非常规端口、查询串及片段。门户、WebVPN 和认证、支付业务在外部浏览器办理。只展示公开原始地址，不保存登录状态或认证链接。

社区目录、校方文件、教材和试卷只链接。原创复习卡注明团队笔记、适用范围及版本，确认拥有分发权后才可随包提供、保存或分享。若收到纠错，复核条目 ID、公开来源、内容版本与问题描述，避免附带个人信息。对错误或权属存疑的内容，先停止推荐和分发，撤下相关动作及目录，替换或移除所有引用后再删来源。重新校验、复核、记录变更。建议每周核对竞赛入口，重要截止前交叉检查，按学期检查校历与工具许可。

## 离线升级与回滚

- 应用调用 `resolveContent(candidate, previous)`。校验通过后才可保存新内容快照。若新包损坏或格式未知，重新校验上一可用包并提示沿用版本。首次没有有效内容时显示恢复提示，换回可用版本后重试。内容快照与个人计划分开，不通过清除个人记录来修复内容。
- 人工回滚时找回已复核版本的 JSON、必要的对应客户端及素材。可先把候选文件放在工作区运行 `pnpm content:check` 校验，再通过版本控制恢复相应变更，重新构建与测试。避免复用已经撤下的 ID 或让滚回的旧通知重新派发日期。使用测试副本确认旧任务、进度、收藏仍在。
- 复核时特别检查坏引用、重复 ID、无效日期、未知版本、已撤下来源以及改期后的旧任务。

### 用副本复现实测

在根目录执行 `node --import tsx scripts/content-rehearsal.cjs --check`。脚本调用与客户端相同的 `repository`，把测试输入和缓存留在内存，校验结果是否与[演练原始记录](evidence/M4/content-recovery.json)逐字节相同。维护者确认变更并需要刷新当前证据时，可去掉 `--check`。操作不会修改种子及个人数据库。

演练先模拟首次损坏和恢复，再用临时关键词验证新索引生效。随后逐个破坏版本号、来源 ID、步骤引用、截止事项引用、日期、主机、学期区间、课程目录和已撤下通知的关联。每次都核对错误路径、保留版本及缓存摘要。最后清理引用后合法撤下示例通知，恢复原版时比对缓存和种子摘要。演练数据中的改期和临时关键词仅服务于测试，不能当作校方更新。
