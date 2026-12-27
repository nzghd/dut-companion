# Android 发行运行时依赖

根据 Gradle 的 releaseRuntimeClasspath 依赖树取最终解析结果。忽略仅作为约束的行，按解析后的 Maven 坐标去重。项目模块单列。坐标不表示所有代码都保留在最终 APK 中。

从本机构建缓存或 Expo 包内的 Maven 仓库读取 POM。子级未声明时向上查找最多五层父级 POM。名称、许可网址、声明所在坐标及提取原文的归档成员路径见 [android.json](android.json)。表中“仅声明”表示未在所读归档的指定位置发现非空原文。

项目模块有 `expo`、`expo-constants`、`expo-dom-webview`、`expo-log-box`、`expo-modules-core`、`react-native-safe-area-context`、`react-native-screens`、`react-native-svg`。

| 解析后坐标 | POM 中的许可名称 | 声明来源 | 原文及声明文件 |
| --- | --- | --- | --- |
| `androidx.activity:activity-ktx:1.8.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.activity:activity:1.8.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.annotation:annotation-experimental:1.4.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.annotation:annotation-jvm:1.9.1` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.annotation:annotation:1.9.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.appcompat:appcompat-resources:1.7.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.appcompat:appcompat:1.7.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.arch.core:core-common:2.2.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.arch.core:core-runtime:2.2.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.autofill:autofill:1.3.0` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.browser:browser:1.6.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.cardview:cardview:1.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.collection:collection-jvm:1.4.4` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.collection:collection-ktx:1.4.4` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.collection:collection:1.4.4` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.concurrent:concurrent-futures:1.1.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.constraintlayout:constraintlayout-core:1.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.constraintlayout:constraintlayout:2.1.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.coordinatorlayout:coordinatorlayout:1.2.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.core:core-ktx:1.17.0` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.core:core-viewtree:1.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.core:core:1.17.0` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.cursoradapter:cursoradapter:1.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.customview:customview:1.1.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.datastore:datastore-android:1.1.7` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.datastore:datastore-core-android:1.1.7` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.datastore:datastore-core-okio-jvm:1.1.7` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.datastore:datastore-core-okio:1.1.7` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.datastore:datastore-core:1.1.7` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.datastore:datastore-preferences-android:1.1.7` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.datastore:datastore-preferences-core-android:1.1.7` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.datastore:datastore-preferences-core:1.1.7` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.datastore:datastore-preferences-external-protobuf:1.1.7` | BSD-3-Clause | 构建缓存 | 仅声明 |
| `androidx.datastore:datastore-preferences-proto:1.1.7` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.datastore:datastore-preferences:1.1.7` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.datastore:datastore:1.1.7` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.documentfile:documentfile:1.1.0` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.drawerlayout:drawerlayout:1.1.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.dynamicanimation:dynamicanimation:1.1.0` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.emoji2:emoji2-views-helper:1.3.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.emoji2:emoji2:1.3.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.fragment:fragment-ktx:1.8.9` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.fragment:fragment:1.8.9` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.graphics:graphics-shapes-android:1.0.1` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.graphics:graphics-shapes:1.0.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.interpolator:interpolator:1.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.legacy:legacy-support-core-utils:1.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.lifecycle:lifecycle-common-java8:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.lifecycle:lifecycle-common-jvm:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.lifecycle:lifecycle-common:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.lifecycle:lifecycle-livedata-core-ktx:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.lifecycle:lifecycle-livedata-core:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.lifecycle:lifecycle-livedata:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.lifecycle:lifecycle-process:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.lifecycle:lifecycle-runtime-android:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.lifecycle:lifecycle-runtime-ktx-android:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.lifecycle:lifecycle-runtime-ktx:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.lifecycle:lifecycle-runtime:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.lifecycle:lifecycle-viewmodel-android:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.lifecycle:lifecycle-viewmodel-ktx:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.lifecycle:lifecycle-viewmodel-savedstate-android:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.lifecycle:lifecycle-viewmodel-savedstate:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.lifecycle:lifecycle-viewmodel:2.9.3` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.loader:loader:1.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.localbroadcastmanager:localbroadcastmanager:1.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.print:print:1.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.profileinstaller:profileinstaller:1.4.0` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.recyclerview:recyclerview:1.2.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.resourceinspection:resourceinspection-annotation:1.0.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.savedstate:savedstate-android:1.3.1` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.savedstate:savedstate-ktx:1.3.1` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.savedstate:savedstate:1.3.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.startup:startup-runtime:1.1.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.swiperefreshlayout:swiperefreshlayout:1.1.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.tracing:tracing-ktx:1.2.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.tracing:tracing:1.2.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.transition:transition-ktx:1.7.0` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.transition:transition:1.7.0` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.vectordrawable:vectordrawable-animated:1.1.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.vectordrawable:vectordrawable:1.1.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.versionedparcelable:versionedparcelable:1.1.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.viewpager2:viewpager2:1.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.viewpager:viewpager:1.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.window:window-core-android:1.5.1` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `androidx.window:window-core:1.5.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `androidx.window:window:1.5.1` | The Apache Software License, Version 2.0 | 构建缓存 | [LICENSE.txt](text/809fa1ed21450f59827d1e9aec720bbc4b687434fa22283c6cb5dd82a47ab9c0.txt) |
| `com.android.installreferrer:installreferrer:2.2` | Android Software Development Kit License | 构建缓存 | 仅声明 |
| `com.facebook.fbjni:fbjni:0.7.0` | APACHE-2 | 构建缓存 | 仅声明 |
| `com.facebook.fresco:animated-base:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:animated-drawable:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:animated-gif-lite:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:animated-gif:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:drawee:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:fbcore:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:fresco:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:imagepipeline-base:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:imagepipeline-native:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:imagepipeline-okhttp3:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:imagepipeline:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:memory-type-ashmem:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:memory-type-java:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:memory-type-native:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:middleware:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:nativeimagefilters:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:nativeimagetranscoder:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:soloader:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:ui-common:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:ui-core:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:urimod:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:vito-core-common-impl:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:vito-core-impl:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:vito-core-java-impl:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:vito-core:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:vito-drawee-support:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:vito-options:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:vito-provider:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:vito-renderer:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:vito-source:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.fresco:webpsupport:3.7.0` | MIT | 构建缓存 | 仅声明 |
| `com.facebook.hermes:hermes-android:260318099.0.5` | MIT License | 构建缓存 | 仅声明 |
| `com.facebook.infer.annotation:infer-annotation:0.18.0` | MIT license | 构建缓存 | 仅声明 |
| `com.facebook.react:react-android:0.88.2` | MIT License | 构建缓存 | 仅声明 |
| `com.facebook.soloader:annotation:0.12.1` | Apache-2 | 构建缓存 | 仅声明 |
| `com.facebook.soloader:nativeloader:0.12.1` | Apache-2 | 构建缓存 | 仅声明 |
| `com.facebook.soloader:soloader:0.12.1` | Apache-2 | 构建缓存 | 仅声明 |
| `com.facebook.yoga:proguard-annotations:1.19.0` | MIT License | 构建缓存 | 仅声明 |
| `com.google.android.datatransport:transport-api:3.1.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.android.datatransport:transport-backend-cct:3.1.9` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.android.datatransport:transport-runtime:3.1.9` | The Apache Software License, Version 2.0 | 构建缓存 | [third_party_licenses.txt](text/00bdeca73c2a7724261eb7443713e3b4b913ba0907dfe5c4d67d87f3920c1e6e.txt) |
| `com.google.android.gms:play-services-base:18.1.0` | Android Software Development Kit License | 构建缓存 | [third_party_licenses.txt](text/fbde608429b624bd4d82a93b8bd90b3d3139d3042df41b6816373fb8a885e458.txt) |
| `com.google.android.gms:play-services-basement:18.3.0` | Android Software Development Kit License | 构建缓存 | [third_party_licenses.txt](text/653d2e7a2bb02c79b897e826df9c3b2d8e8b1a3b2cef5e29585124fa455ddaf5.txt) |
| `com.google.android.gms:play-services-cloud-messaging:17.2.0` | Android Software Development Kit License | 构建缓存 | [third_party_licenses.txt](text/6ad96c63a0e188ed4b1451cf136a8ff8a8d5d1d8ab2f5d4684881e47d323465d.txt) |
| `com.google.android.gms:play-services-stats:17.0.2` | Android Software Development Kit License | 构建缓存 | [third_party_licenses.txt](text/80f044f8fb4473537b5b2d4e52b42b525622b17c6eea0975416df38b807e4eeb.txt) |
| `com.google.android.gms:play-services-tasks:18.1.0` | Android Software Development Kit License | 构建缓存 | [third_party_licenses.txt](text/653d2e7a2bb02c79b897e826df9c3b2d8e8b1a3b2cef5e29585124fa455ddaf5.txt) |
| `com.google.android.material:material:1.13.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.code.findbugs:jsr305:3.0.2` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.code.gson:gson:2.8.6` | Apache 2.0 | 父级 `com.google.code.gson:gson-parent:2.8.6` | 仅声明 |
| `com.google.errorprone:error_prone_annotations:2.26.0` | Apache 2.0 | 构建缓存 | 仅声明 |
| `com.google.firebase:firebase-annotations:17.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.firebase:firebase-common:22.0.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.firebase:firebase-components:19.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.firebase:firebase-datatransport:18.2.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.firebase:firebase-encoders-json:18.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.firebase:firebase-encoders-proto:16.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.firebase:firebase-encoders:17.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.firebase:firebase-iid-interop:17.1.0` | Android Software Development Kit License | 构建缓存 | [third_party_licenses.txt](text/80f044f8fb4473537b5b2d4e52b42b525622b17c6eea0975416df38b807e4eeb.txt) |
| `com.google.firebase:firebase-installations-interop:17.1.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.firebase:firebase-installations:18.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.firebase:firebase-measurement-connector:19.0.0` | Android Software Development Kit License | 构建缓存 | [third_party_licenses.txt](text/241481c4e3a8f515279c256edbf2c9b962f0e075fd42d717bb001889c2a92a35.txt) |
| `com.google.firebase:firebase-messaging:25.0.1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.google.guava:listenablefuture:1.0` | The Apache Software License, Version 2.0 | 父级 `com.google.guava:guava-parent:26.0-android` | 仅声明 |
| `com.parse.bolts:bolts-tasks:1.4.0` | BSD License | 构建缓存 | 仅声明 |
| `com.squareup.okhttp3:okhttp-urlconnection:4.9.2` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.squareup.okhttp3:okhttp:4.9.2` | The Apache Software License, Version 2.0 | 构建缓存 | [NOTICE](text/8a9c58fbded5ea3474315e4a9824ca8b1486098a1a03e897e0b19419d5e1876a.txt) |
| `com.squareup.okio:okio-jvm:3.16.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.squareup.okio:okio:3.16.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.squareup.zstd:zstd-kmp-android:0.4.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.squareup.zstd:zstd-kmp-okio-android:0.4.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.squareup.zstd:zstd-kmp-okio:0.4.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `com.squareup.zstd:zstd-kmp:0.4.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `commons-codec:commons-codec:1.10` | Apache License, Version 2.0 | 父级 `org.apache:apache:15` | [LICENSE.txt](text/3ddf9be5c28fe27dad143a5dc76eea25222ad1dd68934a047064e56ed2fa40c5.txt) · [NOTICE.txt](text/bcb83645cb4d1a46e551f21a53477b3f8b7518471480e1b6afe04a5f9fc3af80.txt) |
| `commons-io:commons-io:1.4` | The Apache Software License, Version 2.0 | 父级 `org.apache:apache:4` | [LICENSE.txt](text/f2ffa5942b316849be283deaeb2912e2e5b5b17e91012bede8210210ff3e91e7.txt) · [NOTICE.txt](text/953ed0a73373ef5eb3529288d5f38c6498b7dd1fa55061dfcc261838af1aa7b8.txt) |
| `expo.modules.asset:expo.modules.asset:58.0.21` | MIT License | `node_modules/expo-asset` | 仅声明 |
| `host.exp.exponent:expo.modules.application:58.1.2` | MIT License | `node_modules/expo-application` | 仅声明 |
| `host.exp.exponent:expo.modules.clipboard:58.0.4` | MIT License | `node_modules/expo-clipboard` | 仅声明 |
| `host.exp.exponent:expo.modules.filesystem:58.0.18` | MIT License | `node_modules/expo-file-system` | 仅声明 |
| `host.exp.exponent:expo.modules.font:58.0.12` | MIT License | `node_modules/expo-font` | 仅声明 |
| `host.exp.exponent:expo.modules.keepawake:58.0.4` | MIT License | `node_modules/expo-keep-awake` | 仅声明 |
| `host.exp.exponent:expo.modules.network:58.0.6` | MIT License | `node_modules/expo-network` | 仅声明 |
| `host.exp.exponent:expo.modules.notifications:58.1.12` | MIT License | `node_modules/expo-notifications` | 仅声明 |
| `host.exp.exponent:expo.modules.sharing:58.0.25` | MIT License | `node_modules/expo-sharing` | 仅声明 |
| `host.exp.exponent:expo.modules.sqlite:58.0.20` | MIT License | `node_modules/expo-sqlite` | 仅声明 |
| `host.exp.exponent:expo.modules.statusbar:58.0.6` | MIT License | `node_modules/expo-status-bar` | 仅声明 |
| `host.exp.exponent:expo.modules.systemui:58.0.7` | MIT License | `node_modules/expo-system-ui` | 仅声明 |
| `host.exp.exponent:expo.modules.webbrowser:58.1.0` | MIT License | `node_modules/expo-web-browser` | 仅声明 |
| `io.github.expo.kolibri:kolibri-android:0.3.0` | The MIT License | 构建缓存 | 仅声明 |
| `io.github.expo.kolibri:runtime:0.3.0` | The MIT License | 构建缓存 | 仅声明 |
| `io.github.expo.pika:pika-api:1.1.0` | The MIT License | 构建缓存 | 仅声明 |
| `io.github.expo:expo-modules-v2-react:0.3.0` | The MIT License | 构建缓存 | 仅声明 |
| `javax.inject:javax.inject:1` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `me.leolin:ShortcutBadger:1.1.22` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `org.brotli:dec:0.1.2` | MIT License | 父级 `org.brotli:parent:0.1.2` | 仅声明 |
| `org.jetbrains.kotlin:kotlin-android-extensions-runtime:2.2.10` | The Apache License, Version 2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlin:kotlin-annotations-jvm:1.3.72` | The Apache License, Version 2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlin:kotlin-bom:1.8.22` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlin:kotlin-parcelize-runtime:2.2.10` | The Apache License, Version 2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlin:kotlin-reflect:2.2.10` | The Apache License, Version 2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlin:kotlin-stdlib-jdk7:2.2.10` | The Apache License, Version 2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlin:kotlin-stdlib-jdk8:1.8.22` | The Apache License, Version 2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlin:kotlin-stdlib:2.2.20` | Apache-2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2` | Apache-2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlinx:kotlinx-coroutines-bom:1.10.2` | Apache-2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlinx:kotlinx-coroutines-core-jvm:1.10.2` | Apache-2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlinx:kotlinx-coroutines-core:1.10.2` | Apache-2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.10.2` | Apache-2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlinx:kotlinx-serialization-bom:1.7.3` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlinx:kotlinx-serialization-core-jvm:1.7.3` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains.kotlinx:kotlinx-serialization-core:1.7.3` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `org.jetbrains:annotations:23.0.0` | The Apache Software License, Version 2.0 | 构建缓存 | 仅声明 |
| `org.jspecify:jspecify:1.0.0` | The Apache License, Version 2.0 | 构建缓存 | 仅声明 |
