import type { Help } from './help';

export const stations = ['盘锦站', '盘锦北站', '营口东站', '大连校区'] as const;
type Station = (typeof stations)[number];
export type Trip = { station?: Station; inbound: boolean };

export function requestedTrip(query: string): Trip {
  const q = query.normalize('NFKC').replace(/\s+/g, '');
  const station = /盘锦北/.test(q)
    ? '盘锦北站'
    : /盘锦(?:火车|高铁)?站/.test(q)
      ? '盘锦站'
      : /营口东/.test(q)
        ? '营口东站'
        : /大连校区|跨校区|虎跃|去大连|回大连/.test(q)
          ? '大连校区'
          : undefined;
  // A bare station name must never silently substitute an arrival itinerary.
  const inbound =
    /返校|接站|来校|回校|报到|(?:到|去|回|往)(?:学校|大工|盘锦校区)|(?:站|大连校区)(?:怎么)?(?:回|到|去|至|→)(?:校区|大学|校园)|从(?:盘锦(?:北)?(?:火车|高铁)?站|营口东站|大连校区)/.test(
      q,
    );
  return { station, inbound };
}
export function railHelp({ station, inbound }: Trip): Help {
  if (!station)
    return {
      title: inbound ? '从哪里回盘锦校区？' : '从盘锦校区出发，去哪儿？',
      body: '先按车票选择车站。三座车站的乘车点不同，寒假送站专车需另查校区通知。',
      links: ['pjTraffic', 'pj'],
    };
  const title = inbound ? station + ' → 盘锦校区' : '盘锦校区 → ' + station;
  if (station === '营口东站' || station === '大连校区') {
    const east = station === '营口东站';
    const route = east
      ? inbound
        ? '周一 08:15 在营口东站出站口外临时停车场上车。'
        : '周五 16:15 在 G01 门前上车，前往营口东站。'
      : inbound
        ? '周日 16:00 在大连科技园门前上车。'
        : '周五 16:00 在盘锦校区东门外上车。';
    return {
      title,
      body: route + '这是总务部 2025 年 9 月公布的常规安排，节假日可能调整。请先核对当周班次。',
      links: ['bus', 'pjTraffic', 'pj'],
    };
  }
  const north = station === '盘锦北站';
  if (inbound)
    return {
      title,
      body:
        (north ? '先从盘锦北站乘 81 路至盘锦站。' : '') +
        '迎新网指引为盘锦站乘 T1 或 T2 到辽河大桥，再转辽 2 路到大连理工大学盘锦校区站。接站服务限报到日，出发前请核当日班次。',
      links: ['rail', 'pj'],
    };
  if (north)
    return {
      title,
      body: '先在“盘锦出行”或地图中将终点设为盘锦北站，核对上车点与换乘。尚未核实校区直达北站的班车。请勿按盘锦站的路线赶车。',
      links: ['pjTraffic', 'pj', 'pjPlanner'],
    };
  return {
    title,
    body: '可在“盘锦出行”查「大连理工大学盘锦校区站 → 辽河大桥 → 盘锦火车站」。往年线路为辽东湾 2 路转 T1，出发前请核对乘车方向、站点和末班车。',
    warning: '未核实当日班次或寒假送站专车。G01 门前常规班车去营口东站。',
    detail:
      '市政府 2020 年答复列出从理工大学到辽河大桥的方向，2021 年资料列出 T1 两端站点。仅作换乘检索线索，不保证目前仍可这样换乘。',
    links: ['pjTraffic', 'pj', 'pjPlanner', 'pjOutbound', 'pjT1'],
  };
}
