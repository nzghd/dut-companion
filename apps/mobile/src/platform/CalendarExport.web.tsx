import CalendarPlus from 'lucide-react-native/icons/calendar-plus';
import type { Task } from '../data/types';
import { useApp } from '../runtime';
import { Button, Panel, Sub, Txt } from '../ui';
import { calendarFile, previousEvening } from './calendarFile';
import { beijingDate } from '@dut/domain';

export function CalendarExport({ task, changed }: { task: Task; changed: boolean }) {
  const { clock, notify } = useApp();
  if (task.done || (!task.date && task.remindAt === null)) return null;
  const timed = task.remindAt !== null;
  const prior = previousEvening(task, clock.now());
  function download(alarm?: 'previous-evening') {
    const now = clock.now();
    if (alarm && previousEvening(task, now) === null) {
      notify('这个时刻已过，请自选提醒时间。');
      return;
    }
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
      x.toString(16).padStart(2, '0'),
    ).join('');
    const data = calendarFile(task, now, nonce, alarm);
    const file = URL.createObjectURL(new Blob([data], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = file;
    link.download = 'dut-plan.ics';
    link.rel = 'noopener';
    document.body.appendChild(link);
    try {
      link.click();
      notify(
        alarm || timed
          ? '请导入日历文件，并确认提醒时间和通知权限。'
          : '请打开日历文件，在系统日历中确认添加。',
      );
    } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(file), 60000);
    }
  }
  return (
    <Panel>
      <Txt weight="600">添加到系统日历</Txt>
      <Sub>
        {changed
          ? '先保存修改，再打开计划导出。'
          : timed
            ? '按已保存的提醒时刻导出。导入后请核对日历的时区和提醒设置。'
            : prior !== null
              ? '保留计划日期。可附带前一天 ' +
                beijingDate(prior) +
                ' 19:00 的提醒（北京时间）。日历可能忽略提醒，导入后请核对。'
              : '按个人日期导出全天事项，可在系统日历中补充提醒。'}
      </Sub>
      {!changed && prior !== null && (
        <Button
          icon={CalendarPlus}
          testID="export-previous-evening"
          label="导出日历 · 含前一晚提醒"
          kind="soft"
          onPress={() => download('previous-evening')}
        />
      )}
      <Button
        icon={CalendarPlus}
        label={prior !== null ? '仅导出全天事项' : '导出日历文件'}
        kind={prior !== null ? 'link' : 'soft'}
        disabled={changed}
        onPress={() => download()}
      />
      <Sub>
        文件含计划名称和时间。日历可能同步到你的账号，后续修改和删除不会同步，重复导入可能产生多条记录。
      </Sub>
    </Panel>
  );
}
