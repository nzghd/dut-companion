import { useState } from 'react';
import BookText from 'lucide-react-native/icons/book-text';
import { Button, Item, Line, Page, Panel, Stack, Sub, Txt, Field } from '../ui';

type Notice = { name: string; version: string; license: string; text: string };
function notices() {
  return require('../licenses.json') as Notice[];
}
export function Licenses() {
  const [search, setSearch] = useState('');
  const [item, setItem] = useState<Notice | null>(null);
  const rows = notices().filter((x) => x.name.toLowerCase().includes(search.toLowerCase().trim()));
  return (
    <Page key={item?.name ?? 'index'} title="许可与致谢">
      {item ? (
        <Stack>
          <Button label="返回组件列表" kind="link" onPress={() => setItem(null)} />
          <Panel>
            <Txt heading weight="700" size={21}>
              {item.name}
            </Txt>
            <Sub>
              {item.version} · {item.license}
            </Sub>
            <Txt size={14} selectable>
              {item.text || '详见工程内第三方许可清单。'}
            </Txt>
          </Panel>
        </Stack>
      ) : (
        <>
          <Panel>
            <Txt size={18} heading weight="600">
              感谢开源贡献者
            </Txt>
            <Txt>大工同行由学生维护。下方可以查阅应用使用的开源组件和许可原文。</Txt>
            <Sub>校方及社区链接中的内容归各自权利人所有。</Sub>
          </Panel>
          <Field
            label="按组件名称查找"
            hideLabel
            placeholder="查找组件"
            value={search}
            onChangeText={setSearch}
            maxLength={80}
          />
          {!rows.length ? (
            <Sub>没有匹配的组件。</Sub>
          ) : (
            <Panel flat>
              {rows.map((x, i) => (
                <Stack gap={0} key={x.name + '-' + x.version + '-' + i}>
                  {!!i && <Line />}
                  <Item
                    icon={BookText}
                    title={x.name}
                    description={x.version + ' · ' + x.license}
                    onPress={() => setItem(x)}
                  />
                </Stack>
              ))}
            </Panel>
          )}
        </>
      )}
    </Page>
  );
}
