import { useState } from 'react';
import { Button, Row, Stack, Sub, Txt } from '../ui';

/** A local walkthrough. Never accesses Word, the clipboard or a user's document. */
export function WordCitation() {
  const [practice, setPractice] = useState<'ready' | 'typed' | 'linked'>('ready');
  return (
    <Stack gap={9}>
      <Txt weight="600" size={16} testID="word-citation">
        在 Word 里插入第一条引用
      </Txt>
      <Sub>电脑端示例 · 用一篇自己读过的文章试一次</Sub>
      <Txt size={15}>
        1　将文献导入 NoteExpress，核对题名、作者和年份。在 Word 里把光标放到需要引用的句子后面。
      </Txt>
      <Txt size={15}>
        2　切回 NoteExpress，选中这条题录，点「引用」。也可以在 Word 的 NoteExpress
        插件里点「插入引文」。
      </Txt>
      <Txt size={15}>
        3　在「样式」或「格式化」里选课程要求的格式。检查正文标记和文末文献是否指向同一篇，再保存。
      </Txt>
      <Sub>
        看不到插件时，先保存文档，确认电脑已安装并启用兼容当前 Word 版本的写作插件，再重开 Word。
      </Sub>
      <Txt size={15} weight="600">
        试一遍 · 顺序编码制
      </Txt>
      <Sub>下面的文献是练习用的虚构条目。选一种插入方式，看看正文和文末怎样变化。</Sub>
      <Txt size={15} selectable>
        校园树木的观测记录需要注明时间{practice === 'ready' ? '│' : '[1]'}。
      </Txt>
      {practice === 'linked' && (
        <Txt size={14} selectable>
          参考文献　[1] 林示例. 校园观察记录方法[M]. 示例出版社, 2026.
        </Txt>
      )}
      {practice === 'typed' && <Sub warn>只打出了编号，文末还没有对应题录。试试用插件插入。</Sub>}
      {practice === 'linked' && (
        <Sub>
          正文和文末已有对应标记。回到电脑，核对自己的题名、作者和样式。这里的演示不会改动 Word 文档。
        </Sub>
      )}
      <Row wrap>
        <Button label="手打编号" kind="border" onPress={() => setPractice('typed')} />
        <Button label="模拟插入引文" kind="soft" onPress={() => setPractice('linked')} />
        {practice !== 'ready' && (
          <Button label="重试演示" kind="link" onPress={() => setPractice('ready')} />
        )}
      </Row>
    </Stack>
  );
}
