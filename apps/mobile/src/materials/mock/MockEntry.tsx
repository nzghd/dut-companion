import Timer from 'lucide-react-native/icons/timer';
import { useIsFocused } from '@react-navigation/native';
import { useApp, useNav } from '../../runtime';
import { Item, Panel } from '../../ui';
import { courses, type CourseId } from './courses';

export function MockEntry({ course }: { course: CourseId }) {
  const { title } = courses[course];
  const nav = useNav();
  const { clock, mock } = useApp();
  const focused = useIsFocused();
  const paper = focused ? mock.current[course] : null;
  const action = !paper
    ? '开始练习'
    : paper.finished !== undefined || paper.deadline <= clock.now()
      ? '查看复盘'
      : '继续作答';
  return (
    <Panel flat>
      <Item
        icon={Timer}
        iconTone="teal"
        testID={course + '-mock'}
        title={title + ' · ' + action}
        label={title}
        description={
          paper
            ? '离线原创 · 本轮 ' + paper.ids.length + ' 题'
            : '原创模拟卷 · 20 分钟 10 题 · 错题换练'
        }
        onPress={() => nav.push('TimedMock', { course })}
      />
    </Panel>
  );
}
