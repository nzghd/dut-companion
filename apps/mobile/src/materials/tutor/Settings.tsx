import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useApp, useNav } from '../../runtime';
import {
  Page,
  Panel,
  Section,
  Sub,
  Button,
  Stack,
  Row,
  Chip,
  Field,
  Txt,
  Tag,
  Message,
  useColors,
} from '../../ui';
import { providers, type Provider } from './protocol';
import { onLeave, tutor, tutorAvailable, useTutor } from './session';

export function TutorSettings() {
  const nav = useNav();
  return <TutorSetup onClose={() => nav.goBack()} />;
}

// A practice opened in a modal can use the same form without navigating away
// from the unsaved question, or putting its contents into route parameters.
export function TutorSetup({ onClose }: { onClose: () => void }) {
  const active = useTutor(),
    c = useColors(),
    { notify } = useApp();
  const [provider, setProvider] = useState<Provider>(active?.provider || 'deepseek');
  const [base, setBase] = useState(active?.provider === 'custom' ? active.endpoint : '');
  const [model, setModel] = useState<string>(active?.model || providers.deepseek.model);
  const [key, setKey] = useState(''),
    [error, setError] = useState('');
  const style = { borderWidth: 1, borderColor: c.border };
  const custom = provider === 'custom';
  useEffect(() => onLeave(() => setKey('')), []);
  function choose(p: Provider) {
    if (p === provider) return;
    setKey('');
    setError('');
    setProvider(p);
    setBase('');
    setModel(providers[p].model);
  }
  function save() {
    if (!tutorAvailable) return;
    const reason = tutor.enable({ provider, base, model, key });
    if (reason) {
      setError(reason);
      return;
    }
    setKey('');
    onClose();
    notify('本次会话已开启。每次发送前需要确认。');
  }
  function disable() {
    tutor.disable();
    setKey('');
    setError('');
    notify('AI 辅导已关闭，已清除会话密钥');
  }
  return (
    <Page
      title="AI 辅导"
      onBack={onClose}
      testID="tutor-settings"
      footer={
        tutorAvailable ? (
          <Button
            label={active ? '更新本次会话' : '仅本次会话开启'}
            onPress={save}
            disabled={!key.trim()}
          />
        ) : undefined
      }
    >
      <Stack gap={6}>
        <Row wrap>
          <Tag>{active ? '本次会话已开启' : '已关闭'}</Tag>
          <Txt size={17} weight="600">
            用自己的 API 练习
          </Txt>
        </Row>
        <Sub>
          先独立作答，再选提示、检查或换题。设置时不会联网，只有确认发送才会调用服务商，可能产生费用。
        </Sub>
      </Stack>
      {!tutorAvailable ? (
        <Message>
          当前是离线预览或非安全网页。请使用安卓安装包或受信任的 HTTPS 网页启用
          AI，离线例题和自测仍可使用。
        </Message>
      ) : (
        <>
          {active && (
            <Panel>
              <Txt weight="600">
                {active.label} · {active.model}
              </Txt>
              <Sub>{active.endpoint}</Sub>
              <Button label="关闭并清除密钥" kind="danger" onPress={disable} />
            </Panel>
          )}
          <Section title="服务商">
            <Row wrap gap={6}>
              {(Object.keys(providers) as Provider[]).map((p) => (
                <Chip
                  key={p}
                  label={providers[p].label}
                  active={p === provider}
                  onPress={() => choose(p)}
                />
              ))}
            </Row>
            {custom ? (
              <Stack>
                <Field
                  label="HTTPS 接口地址"
                  value={base}
                  onChangeText={(v) => {
                    setBase(v);
                    setKey('');
                    setError('');
                  }}
                  autoCapitalize="none"
                  autoComplete="off"
                  style={style}
                  maxLength={360}
                  placeholder="https://api.example.org/v1"
                />
                <Sub warn>
                  仅使用你信任的 Chat Completions 服务。填 Base URL
                  或完整地址，密钥会直接发给该域名。更改地址后需重新输入密钥。
                </Sub>
              </Stack>
            ) : (
              <Sub>{providers[provider].base}/chat/completions</Sub>
            )}
            <Field
              label="模型名称"
              value={model}
              onChangeText={(v) => {
                setModel(v);
                setError('');
              }}
              style={style}
              autoCapitalize="none"
              autoComplete="off"
              maxLength={120}
              placeholder="服务商提供的模型 ID"
            />
            <Field
              label="API 密钥"
              value={key}
              onChangeText={(v) => {
                setKey(v);
                setError('');
              }}
              secureTextEntry
              autoComplete="off"
              importantForAutofill="noExcludeDescendants"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={512}
              style={style}
              placeholder={active ? '更新时请重新填写' : '仅在内存中使用'}
            />
            {!!error && <Message warn>{error}</Message>}
          </Section>
          <Panel>
            <Txt weight="600">发送前可以逐字检查</Txt>
            <Sub>
              只发送确认页列出的选段文字、问题、作答、教学指令与模型参数。密钥用于请求认证。参考解析、历史作答、原文件、照片和其他段落不会自动附带。请先移除个人信息。
            </Sub>
            <Sub>
              建议使用独立、限额、可撤销的密钥。请在服务商处确认计费与数据保留规则。不要输入个人信息或未公开的题目。
            </Sub>
            <Sub>
              {Platform.OS === 'web'
                ? '仅在你信任的网页和浏览器中填写。切到后台、关闭或离开网页时清除会话密钥，部分服务不支持浏览器跨域请求。'
                : '切到后台或结束应用时会清除会话密钥。'}{' '}
              关闭后仍可离线练习。
            </Sub>
          </Panel>
        </>
      )}
    </Page>
  );
}
