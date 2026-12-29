# 第三方组件与署名

本地内容和个人记录可离线使用，学校网页需要联网。下表区分安装目录、打包记录和第三方声明，方便复核移动端与开发环境各自涉及的组件。

| 范围 | 本次核对 | 明细 |
| --- | --- | --- |
| npm 安装 | 560 个安装位置，合并为 533 个包名与版本组合，均在锁文件中找到 | [逐包路径和许可](licenses/npm.md) · [原文件索引](licenses/npm.json) |
| Metro | Android release 应用入口，源映射引用 68 个安装位置 | [包名与版本](licenses/runtime.json) |
| Android 原生 | 8 个项目模块，200 个解析后的 Maven 坐标。5 项由父 POM 提供许可声明 | [坐标和声明](licenses/android.md) · [原文件索引](licenses/android.json) |
| 应用内许可 | 81 项组件与数据来源声明 | [按需加载的数据](../apps/mobile/src/licenses.json) |

应用内清单包含移动端与内容包的直接依赖、Metro 源映射中出现的包，以及 Gradle 项目和 Expo 本地 Maven 仓库能对应到的 npm 包。该范围也涵盖部分 Web 适配组件。开发工具与更多传递依赖可在上面的完整安装清单查询。

## 署名与使用范围

- 校园功能的[独立实现与验证](independence.md)和[外部参考记录](references.md)单独列出。
- Lucide React Native 的许可同时包含 Lucide Icons and Contributors 的 ISC 文本、派生图标名单和 Cole Bemis 的 Feather MIT 声明。应用内保留完整文件。
- React、React Native、Expo、React Navigation、Zod 等组件按实际安装版本列出。相同字节的许可与声明只在文档目录保留一份，用 SHA-256 区分。共归档 252 个不同的非空文本文件。以下表格列出移动端清单，完整原文可直接打开。

| 名称 | 版本 | 包声明 | 收录依据 | 原文 |
| --- | --- | --- | --- | --- |
| `lucide-react-native` | `1.96.0` | ISC | 直接依赖、Android JS | [LICENSE](licenses/text/b495047bd93a9b06913511076f504daba17d5bbeb3e0650f3bb53a4220329c57.txt) |
| `react` | `19.3.0` | MIT | 直接依赖、Android JS | [LICENSE](licenses/text/da6d3703ed11cbe42bd212c725957c98da23cbff1998c05fa4b3d976d1a58e93.txt) |
| `react-native` | `0.88.2` | MIT | 直接依赖、Android JS | [LICENSE](licenses/text/da6d3703ed11cbe42bd212c725957c98da23cbff1998c05fa4b3d976d1a58e93.txt) |
| `expo` | `58.1.5` | MIT | 直接依赖、Android JS、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-sqlite` | `58.0.20` | MIT | 直接依赖、Android JS、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-notifications` | `58.1.12` | MIT | 直接依赖、Android JS、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `zod` | `4.6.7` | MIT | 直接依赖、Android JS | [LICENSE](licenses/text/3f1189b28e3866e0d979968d466b78f813f76827cfdca1fbb124cc0a5c8841f8.txt) |
| `@babel/runtime` | `7.29.20` | MIT | Android JS | [LICENSE](licenses/text/117da2af0d4ce0fe1c8e19b5cff9dcd806adf973d328d27b11d4448c4ff24f76.txt) |
| `@expo/cli` | `58.1.27` | MIT | Android JS | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) · [LICENSE-third-party](licenses/text/377f1a9763b9dd9dad730c1534fe2f215496eda131553a16f3f9251f559e3a59.txt) |
| `@expo/devtools` | `58.0.2` | MIT | Android JS | [LICENSE](licenses/text/16feb932ce2ba7bc7712657bb28afe409eaa4334f9f05d0e1b7a5f12bf6132f4.txt) |
| `@expo/dom-webview` | `58.0.2` | MIT | Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `@expo/log-box` | `58.0.16` | MIT | Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `@expo/metro-runtime` | `58.0.19` | MIT | 直接依赖 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `@react-native/asset-utils` | `0.88.2` | MIT | Android JS | [同仓参考](licenses/text/da6d3703ed11cbe42bd212c725957c98da23cbff1998c05fa4b3d976d1a58e93.txt) |
| `@react-native/js-polyfills` | `0.88.2` | MIT | Android JS | [同仓参考](licenses/text/da6d3703ed11cbe42bd212c725957c98da23cbff1998c05fa4b3d976d1a58e93.txt) |
| `@react-native/normalize-colors` | `0.88.2` | MIT | Android JS | [同仓参考](licenses/text/da6d3703ed11cbe42bd212c725957c98da23cbff1998c05fa4b3d976d1a58e93.txt) |
| `@react-native/virtualized-lists` | `0.88.2` | MIT | Android JS | [同仓参考](licenses/text/da6d3703ed11cbe42bd212c725957c98da23cbff1998c05fa4b3d976d1a58e93.txt) |
| `@react-navigation/bottom-tabs` | `7.24.0` | MIT | 直接依赖、Android JS | [LICENSE](licenses/text/c3bc4b85acdbcfe7b2ffe3c986dcfc0cc98980c1b98154c87fa5a894acd9ac78.txt) |
| `@react-navigation/core` | `7.25.3` | MIT | Android JS | [LICENSE](licenses/text/c3bc4b85acdbcfe7b2ffe3c986dcfc0cc98980c1b98154c87fa5a894acd9ac78.txt) |
| `@react-navigation/elements` | `2.9.49` | MIT | Android JS | [LICENSE](licenses/text/c3bc4b85acdbcfe7b2ffe3c986dcfc0cc98980c1b98154c87fa5a894acd9ac78.txt) |
| `@react-navigation/native` | `7.5.5` | MIT | 直接依赖、Android JS | [LICENSE](licenses/text/c3bc4b85acdbcfe7b2ffe3c986dcfc0cc98980c1b98154c87fa5a894acd9ac78.txt) |
| `@react-navigation/native-stack` | `7.22.0` | MIT | 直接依赖、Android JS | [LICENSE](licenses/text/c3bc4b85acdbcfe7b2ffe3c986dcfc0cc98980c1b98154c87fa5a894acd9ac78.txt) |
| `@react-navigation/routers` | `7.6.6` | MIT | Android JS | [LICENSE](licenses/text/c3bc4b85acdbcfe7b2ffe3c986dcfc0cc98980c1b98154c87fa5a894acd9ac78.txt) |
| `@ungap/structured-clone` | `1.4.1` | ISC | Android JS | [LICENSE](licenses/text/dc6d4961d8b6ee747231582ae9c53ce1d66bf76bc9f5a28f554c0e97210953bf.txt) |
| `abort-controller` | `3.0.0` | MIT | Android JS | [LICENSE](licenses/text/dbbf03317f0101fed5643cd87ca80fb769e358fa4f428445bf2315deeb23a154.txt) |
| `await-lock` | `2.2.2` | MIT | Android JS | [LICENSE](licenses/text/396eefd21683c5f4de3640e7627638d07be75126f896d3ee0cf924cbff64e0a2.txt) |
| `base64-js` | `1.5.1` | MIT | 直接依赖、Android JS | [LICENSE](licenses/text/5b37224c080cdcc97c871ada971c224e9926370fe74f11b539aa1cf9f3b1aca1.txt) |
| `color` | `4.2.3` | MIT | Android JS | [LICENSE](licenses/text/4c0844caafd3db9a4b643ea493558873710f4e9c8b257887ba066e5e80557848.txt) |
| `color-convert` | `2.0.1` | MIT | Android JS | [LICENSE](licenses/text/693866fc419c6f61c8570438ec00659d156ec2b4d4a4d04091711f5f11a365d4.txt) |
| `color-name` | `1.1.4` | MIT | Android JS | [LICENSE](licenses/text/c064f7a3e353bc1bc977f3c897941c75ef763f44f41677e0a15370ca0853d6e2.txt) |
| `color-string` | `1.9.1` | MIT | Android JS | [LICENSE](licenses/text/8984783ab2478bbee455f0eb6c375b5b62c57c86d4a55f6bf96dfd08e8d48a10.txt) |
| `dom-serializer` | `2.0.0` | MIT | Android JS | [LICENSE](licenses/text/94cfe87de9b178e8fee313a19178e625129e2ce559db32e772e7bd95114ee6ff.txt) |
| `domelementtype` | `2.3.0` | BSD-2-Clause | Android JS | [LICENSE](licenses/text/cb992345949ccd6e8394b2cd6c465f7b897c864f845937dbf64e8997f389e164.txt) |
| `domhandler` | `5.0.3` | BSD-2-Clause | Android JS | [LICENSE](licenses/text/cb992345949ccd6e8394b2cd6c465f7b897c864f845937dbf64e8997f389e164.txt) |
| `domutils` | `3.2.2` | BSD-2-Clause | Android JS | [LICENSE](licenses/text/cb992345949ccd6e8394b2cd6c465f7b897c864f845937dbf64e8997f389e164.txt) |
| `entities` | `4.5.0` | BSD-2-Clause | Android JS | [LICENSE](licenses/text/cb992345949ccd6e8394b2cd6c465f7b897c864f845937dbf64e8997f389e164.txt) |
| `escape-string-regexp` | `4.0.0` | MIT | Android JS | [license](licenses/text/5c932d88256b4ab958f64a856fa48e8bd1f55bc1d96b8149c65689e0c61789d3.txt) |
| `event-target-shim` | `5.0.1` | MIT | Android JS | [LICENSE](licenses/text/97d87142793695cd73243de7258694abe85b3b6060fca7f247b0a2afa8219678.txt) |
| `expo-application` | `58.1.2` | MIT | Android JS、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-asset` | `58.0.21` | MIT | 直接依赖、Android JS、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-clipboard` | `58.0.4` | MIT | 直接依赖、Android JS、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-constants` | `58.0.16` | MIT | Android JS、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-file-system` | `58.0.18` | MIT | 直接依赖、Android JS、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-font` | `58.0.12` | MIT | 直接依赖、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-keep-awake` | `58.0.4` | MIT | Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-modules-core` | `58.2.4` | MIT | Android JS、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-network` | `58.0.6` | MIT | 直接依赖、Android JS、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-sharing` | `58.0.25` | MIT | 直接依赖、Android JS、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-status-bar` | `58.0.6` | MIT | 直接依赖、Android JS、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-system-ui` | `58.0.7` | MIT | 直接依赖、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `expo-web-browser` | `58.1.0` | MIT | 直接依赖、Android JS、Android 原生 | [LICENSE](licenses/text/fb3ca4a837f5779e83cef89b78253a8949cfb9429c340309f62d0465ec6610b4.txt) |
| `fast-deep-equal` | `3.1.5` | MIT | Android JS | [LICENSE](licenses/text/7bf9b2de73a6b356761c948d0e9eeb4be6c1270bd04c79cd489c1e400ffdfc1a.txt) |
| `flow-enums-runtime` | `0.0.6` | MIT | Android JS | [LICENSE](licenses/text/52412d7bc7ce4157ea628bbaacb8829e0a9cb3c58f57f99176126bc8cf2bfc85.txt) |
| `htmlparser2` | `9.1.0` | MIT | 直接依赖、Android JS | [LICENSE](licenses/text/204cfa747341660e4da64cd23e8c876c6b20279d247f48564993d3fc4a2eab47.txt) |
| `invariant` | `2.2.4` | MIT | Android JS | [LICENSE](licenses/text/f657f99d3fb9647db92628e96007aabb46e5f04f33e49999075aab8e250ca7ce.txt) |
| `is-arrayish` | `0.3.4` | MIT | Android JS | [LICENSE](licenses/text/92b07a2e5b0e051d37dde85042c736d6d551cfcbc0983f39d7ef903b3986bbc1.txt) |
| `memoize-one` | `5.2.1` | MIT | Android JS | [LICENSE](licenses/text/b1c501095de70182748cb8e8d97ac5577701a4ef3b755ba30d59fd87b24bdb0f.txt) |
| `nanoid` | `3.3.20` | MIT | Android JS | [LICENSE](licenses/text/da4db1480d9beea3483a2eda5c53b22238d0827d57da162b48f122e04d2d9987.txt) |
| `nullthrows` | `1.1.1` | MIT | Android JS | [LICENSE](licenses/text/dd5f97aa25431e25fea6654f12f4ce167dc19b3148ab515cc271aa8efe6eb0be.txt) |
| `pako` | `1.0.11` | (MIT AND Zlib) | 直接依赖、Android JS | [LICENSE](licenses/text/a04665b3b2de56c66730c1f720f528175739e4104f79073614aa611da1e85539.txt) |
| `promise` | `8.3.0` | MIT | Android JS | [LICENSE](licenses/text/5e733eb92ed0c571da3f27c5da203e0a9f975b4f96e7692c9fa3660ca54820ec.txt) |
| `react-dom` | `19.3.0` | MIT | 直接依赖 | [LICENSE](licenses/text/da6d3703ed11cbe42bd212c725957c98da23cbff1998c05fa4b3d976d1a58e93.txt) |
| `react-freeze` | `1.0.4` | MIT | Android JS | [LICENSE](licenses/text/19ba4296d3501ae3a71920bc9872a5c50ce94105bbf4c2a21d5172658cedd6ae.txt) |
| `react-is` | `19.3.1` | MIT | Android JS | [LICENSE](licenses/text/da6d3703ed11cbe42bd212c725957c98da23cbff1998c05fa4b3d976d1a58e93.txt) |
| `react-native-safe-area-context` | `5.11.1` | MIT | 直接依赖、Android JS、Android 原生 | [LICENSE](licenses/text/f5c7a4d527258e11fdfe3d84eb73cd14fe6d64224ef051e59f6ee21fe378800c.txt) |
| `react-native-screens` | `4.31.0` | MIT | 直接依赖、Android JS、Android 原生 | [LICENSE](licenses/text/95b52e497653b738fd50e4bd3a8197dc41593c63129acb4f8069dbf49530ef82.txt) |
| `react-native-svg` | `15.16.0` | MIT | 直接依赖、Android JS、Android 原生 | [LICENSE](licenses/text/1bc2aa7dad15097cd71308d9ae013ff14d11a84357b170c1554f4035fb8a3acb.txt) |
| `react-native-web` | `0.21.4` | MIT | 直接依赖 | [LICENSE](licenses/text/f961d81b4027c179ccd9200e72fa141f8c0575c1f3c93593f36645dc72bf5216.txt) |
| `regenerator-runtime` | `0.13.11` | MIT | Android JS | [LICENSE](licenses/text/51887a3d47051ac2fce1210562e5b9fe0830a8a8fabeb272c2d586eeb18a05fd.txt) |
| `scheduler` | `0.28.0` | MIT | Android JS | [LICENSE](licenses/text/da6d3703ed11cbe42bd212c725957c98da23cbff1998c05fa4b3d976d1a58e93.txt) |
| `simple-swizzle` | `0.2.4` | MIT | Android JS | [LICENSE](licenses/text/8f67ef1afdbd7b8ddc3e2da9968bb97af30795ae9c90a2cc4d867e5608216973.txt) |
| `stacktrace-parser` | `0.1.11` | MIT | Android JS | [LICENSE](licenses/text/e1898814043cb5500483d9c8517edda824b352f696d35e5043fcfb537c221531.txt) |
| `use-latest-callback` | `0.2.6` | MIT | Android JS | [LICENSE](licenses/text/29de249ac0cee0d56924ff07bdabc8f708ad58432c7a357f6065000c49b12e11.txt) |
| `warn-once` | `0.1.1` | MIT | Android JS | [LICENSE](licenses/text/f9a72660f8b9b8a9ae3773ecaab64f61d1412a4f1c9eb945e455d22608fdc348.txt) |
| `whatwg-fetch` | `3.6.20` | MIT | Android JS | [LICENSE](licenses/text/c887d1c97797646dbb216925ab44a93c6b3e7f03bbe6ef6e0f92b8b8ade63014.txt) |
| `whatwg-url-minimum` | `0.2.0` | MIT | Android JS | [LICENSE.md](licenses/text/c2ecf83f830f226f662c99d003162002c78edd8b59f1105621bdcc2c44043a7d.txt) |

## 缺口与复核边界

- 468 个 npm 包版本在包根目录提供了可归档的许可或声明文件。2 个版本的完整许可取自 README 末尾。11 个子包引用同仓同版本的主包文本，已在索引标明。另有 52 个包版本只读到声明，没有找到包根目录原文。它们未进入本次应用内清单。
- 38 个 Maven 坐标从 JAR、AAR 或 AAR 内的 classes.jar 提取到许可或声明文件。其余条目保留 POM 中的许可声明。归档保留原字节，少量第三方通知可能使用非 UTF-8 编码。
- 当前清单未核对 iOS 构建产生的 CocoaPods 和系统组件，未从二进制文件推断所有嵌套依赖。课程卡中的字体子集与系统字体不属于 npm 包扫描范围。正式发布前应核对目标平台的最终构建、附带字体和原生库的授权及声明。
- 清单按本机依赖快照生成。锁文件 SHA-256 为 `60b25457838ca0c3fd3128a6041fea09f108e76e83e061cbb2dfb3b1874e1466`。源映射只证明该次构建实际引用的包。如果标记为性能测试、跨年测试或未确认入口，请在正式构建完成后重新生成。

### 仅记录许可声明的 npm 版本

`@napi-rs/canvas-win32-x64-msvc@0.1.100`、`@pdf-lib/fontkit@1.1.1`、`@react-native/debugger-frontend@0.88.2`、`@react-native/normalize-colors@0.74.89`、`@react-native/normalize-colors@0.88.1`、`@tesseract.js-data/chi_sim@1.0.0`、`babel-plugin-react-compiler@1.0.0`、`badgin@1.2.3`、`boolbase@1.0.0`、`fb-dotslash@0.5.8`、`flow-estree@0.327.0`、`flow-estree@0.336.0`、`flow-estree@0.340.0`、`flow-parser@0.327.0`、`flow-parser@0.336.0`、`flow-parser@0.340.0`、`hermes-compiler@260318099.0.5`、`jimp-compact@0.16.1`、`metro-babel-transformer@0.87.4`、`metro-babel-transformer@0.88.2`、`metro-cache-key@0.87.4`、`metro-cache-key@0.88.2`、`metro-cache@0.87.4`、`metro-cache@0.88.2`、`metro-config@0.87.4`、`metro-config@0.88.2`、`metro-core@0.87.4`、`metro-core@0.88.2`、`metro-file-map@0.87.4`、`metro-file-map@0.88.2`、`metro-minify-terser@0.87.4`、`metro-minify-terser@0.88.2`、`metro-resolver@0.87.4`、`metro-resolver@0.88.2`、`metro-runtime@0.87.4`、`metro-runtime@0.88.2`、`metro-source-map@0.87.4`、`metro-source-map@0.88.2`、`metro-symbolicate@0.87.4`、`metro-symbolicate@0.88.2`、`metro-transform-plugins@0.87.4`、`metro-transform-plugins@0.88.2`、`metro-transform-worker@0.87.4`、`metro-transform-worker@0.88.2`、`metro@0.87.4`、`metro@0.88.2`、`ob1@0.87.4`、`ob1@0.88.2`、`react-devtools-core@6.1.5`、`stream-buffers@2.2.0`、`structured-headers@0.4.1`、`tr46@0.0.3`

## 重新生成与检查

在工程根目录根据锁文件安装依赖后运行。生成脚本只读清单、许可、源映射和本机构建资料。不会运行依赖包代码、上传依赖或保存本机绝对路径。

~~~powershell
. ./scripts/env.ps1
node scripts/licenses.mjs
node scripts/licenses.mjs --check
~~~

脚本优先读取 Android 发行构建的 Metro 源映射和 `.work/gradle-deps.log`。没有原生构建时，先核对当前安装的每个包名、版本、声明和许可原文摘要，再按归档的 Android 路径复核运行时快照。重装后重复包的数量和位置可能不同。更新依赖或更换系统后，请在实际目标环境重新生成。`--check` 仅比对已生成文件，不写入磁盘。
