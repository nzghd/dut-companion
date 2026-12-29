import { useState } from 'react';
import BookText from 'lucide-react-native/icons/book-text';
import { Button, Item, Line, Page, Panel, Stack, Sub, Txt, Field } from '../ui';

type Notice = { name: string; version: string; license: string; text: string };
function notices() {
  const project: Notice = {
    name: '大工同行',
    version: '原创代码',
    license: 'MITNC-1.0',
    text: (require('../project-license.json') as string[]).join('\n'),
  };
  return [project, ...(require('../licenses.json') as Notice[])];
}
export function Licenses() {
  const [search, setSearch] = useState('');
  const [item, setItem] = useState<Notice | null>(null);
  const query = search.trim().toLowerCase();
  const rows = notices().filter((x) => (x.name + ' ' + x.license).toLowerCase().includes(query));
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
              项目许可与第三方声明
            </Txt>
            <Txt>大工同行的原创代码采用 MITNC-1.0，使用和分发时请查看第 2 条的限制。</Txt>
            <Sub>第三方组件各依其许可。插画、课程资料和校方通知不在代码授权范围内。</Sub>
          </Panel>
          <Field
            label="按组件名称查找"
            hideLabel
            placeholder="查找项目、组件或许可"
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
