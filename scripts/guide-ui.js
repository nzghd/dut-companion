/* global example */
'use strict';
const el = (id) => document.getElementById(id);
const saved = new Set();
let campus = example.campuses[0][0];
const now = () => example.rules[campus][el('date').value];
const buttons = example.campuses.map(([id, name]) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  button.dataset.campus = id;
  button.onclick = () => {
    campus = id;
    render();
  };
  el('campus').append(button);
  return button;
});
for (const day of example.dates) {
  const option = document.createElement('option');
  option.value = day;
  option.textContent = day.replace(/^(\d{4})-(\d+)-(\d+)$/, '$1 年 $2 月 $3 日');
  el('date').append(option);
}
const actions = example.actions.map(({ key, title, due }) => {
  const row = document.createElement('div');
  row.className = 'action';
  const name = document.createElement('strong');
  name.textContent = title;
  const date = document.createElement('span');
  date.textContent = due + ' 截止';
  const button = document.createElement('button');
  button.type = 'button';
  button.onclick = () => {
    if (!now().add || saved.has(key)) return;
    saved.add(key);
    render();
  };
  row.append(name, date, button);
  el('actions').append(row);
  return { button, key, title };
});
function render() {
  const { message, add, past, calendar, example: period } = now();
  for (const button of buttons)
    button.setAttribute('aria-pressed', String(button.dataset.campus === campus));
  el('reason').textContent = message;
  el('calendar').textContent = calendar;
  el('period').textContent = period;
  for (const { button, key, title } of actions) {
    const added = saved.has(key);
    button.disabled = added || !add;
    button.textContent = added ? '已加入' : add ? '＋ 加入计划' : past ? '已归档' : '仅看原文';
    button.setAttribute('aria-label', title + ' · ' + button.textContent);
  }
  el('count').textContent = saved.size
    ? '演示计划 ' + saved.size + ' 项，已加的计划会保留。'
    : '演示不会写入你的日历。';
  el('reset').disabled = saved.size === 0;
}
el('reset').onclick = () => {
  saved.clear();
  render();
};
el('date').onchange = render;
render();
