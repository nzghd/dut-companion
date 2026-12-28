import React, { useState } from 'react';
import { Image, View } from 'react-native';
import Check from 'lucide-react-native/icons/check';
import MapPin from 'lucide-react-native/icons/map-pin';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import GraduationCap from 'lucide-react-native/icons/graduation-cap';
import { type Campus, type Profile } from '@dut/domain';
import { useApp, useNav } from '../runtime';
import {
  Button,
  Chip,
  Field,
  Page,
  Tap,
  Line,
  Panel,
  Row,
  Stack,
  Sub,
  Txt,
  Message,
  useColors,
} from '../ui';

const faculties = [
  ['future-ai', '未来技术 / 人工智能学院'],
  ['math', '数学科学学院'],
  ['software', '软件学院'],
  ['other', '其他学院'],
] as const;
export function facultyLabel(id: string | null) {
  return faculties.find(([key]) => key === id)?.[1] ?? '学院未选';
}
export function ProfileScreen() {
  const { state, seed, commit, dark } = useApp();
  const nav = useNav();
  const first = !state.onboarded;
  const [campus, setCampus] = useState<Campus>(state.profile.campus);
  const [faculty, setFaculty] = useState(state.profile.faculty);
  const [year, setYear] = useState(state.profile.cohort?.toString() || '');
  const [error, setError] = useState('');
  const c = useColors();
  const [advanced, setAdvanced] = useState(!first);
  async function save(skip = false) {
    const value = year.trim();
    if (!skip && value && !/^(19|20)\d{2}$/.test(value)) {
      setError('请填写四位入学年份，如 2024，或留空。');
      return;
    }
    const profile: Profile = skip
      ? { campus: 'unknown', faculty: null, cohort: null }
      : { campus, faculty, cohort: value ? Number(value) : null };
    if (
      (await commit({ type: 'profile', profile }, first ? undefined : '偏好已保存，原有计划已保留')) &&
      !first
    )
      nav.goBack();
  }
  const More = advanced ? ChevronUp : ChevronDown;
  return (
    <Page
      title={first ? undefined : '校园偏好'}
      footer={
        <Stack gap={2}>
          <Button label={first ? '开始使用' : '保存偏好'} onPress={() => void save()} />
          {first && <Button label="跳过，直接进入" kind="link" onPress={() => void save(true)} />}
        </Stack>
      }
    >
      {first && (
        <Stack gap={7} style={{ paddingTop: 10 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Stack gap={10} style={{ flex: 1 }}>
              <Image
                source={require('../../assets/icon.png')}
                style={{ width: 46, height: 46, borderRadius: 12 }}
                accessible={false}
              />
              <Txt size={29} weight="700" heading>
                大工同行
              </Txt>
            </Stack>
            <Image
              source={
                dark ? require('../../assets/bay-dark.png') : require('../../assets/bay-light.png')
              }
              resizeMode="contain"
              style={{ width: '51%', maxWidth: 194, height: 102 }}
              accessible={false}
            />
          </Row>
          <Txt size={16} tone="muted">
            在这里查资料、看通知，安排校园生活。
          </Txt>
        </Stack>
      )}
      <Stack gap={9}>
        <Txt size={18} weight="700" style={{ paddingLeft: 2 }}>
          你在哪个校区？
        </Txt>
        <Panel flat>
          {(['lingshui', 'kaifaqu', 'panjin', 'unknown'] as const).map((code, i) => {
            const active = campus === code;
            return (
              <React.Fragment key={code}>
                {i > 0 && (
                  <View style={{ marginLeft: 50 }}>
                    <Line />
                  </View>
                )}
                <Tap
                  label={seed.campusLabels[code]}
                  selected={active}
                  onPress={() => setCampus(code)}
                  style={{ paddingHorizontal: 16, paddingVertical: 11 }}
                >
                  <Row gap={13}>
                    <MapPin size={20} color={active ? c.accent : c.muted} strokeWidth={1.55} />
                    <Txt size={17} weight={active ? '600' : '400'} style={{ flex: 1 }}>
                      {seed.campusLabels[code]}
                    </Txt>
                    {active ? <Check color={c.accent} size={22} strokeWidth={2.2} /> : null}
                  </Row>
                </Tap>
              </React.Fragment>
            );
          })}
        </Panel>
        <Sub>仅用于判断通知范围，可在「我的」修改。</Sub>
      </Stack>
      <Panel flat>
        <Tap
          label="学院与入学年级"
          onPress={() => setAdvanced(!advanced)}
          style={{ paddingVertical: 15, paddingHorizontal: 18 }}
        >
          <Row gap={13}>
            <GraduationCap color={c.muted} size={20} strokeWidth={1.55} />
            <Txt style={{ flex: 1 }}>学院与入学年级</Txt>
            <Sub>选填</Sub>
            <More color={c.muted} size={17} />
          </Row>
        </Tap>
        {advanced && (
          <Stack style={{ paddingHorizontal: 16, paddingBottom: 18 }} gap={13}>
            <Line />
            <Row wrap>
              {faculties.map(([id, label]) => (
                <Chip
                  label={label}
                  key={id}
                  onPress={() => setFaculty(faculty === id ? null : id)}
                  active={faculty === id}
                />
              ))}
              <Chip label="暂不选择" active={!faculty} onPress={() => setFaculty(null)} />
            </Row>
            <Field
              label="入学年级（选填）"
              style={{ backgroundColor: c.tint }}
              placeholder="例如 2024"
              value={year}
              maxLength={4}
              keyboardType="number-pad"
              onChangeText={(text) => {
                setYear(text);
                setError('');
              }}
            />
            {error ? <Message warn>{error}</Message> : null}
          </Stack>
        )}
      </Panel>
      <Row style={{ alignSelf: 'center', paddingHorizontal: 4 }}>
        <ShieldCheck size={17} color={c.muted} strokeWidth={1.6} />
        <Sub>学生维护 · 非官方应用 · 记录只在本机保存</Sub>
      </Row>
    </Page>
  );
}
