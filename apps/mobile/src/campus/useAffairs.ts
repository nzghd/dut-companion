import { useMemo } from 'react';
import { campusAffairs, type CampusAffair } from '@dut/content/src/notices/affairs';
import { nextBoundary, registration } from '@dut/content/src/notices/editions';
import { beijingDate, type Seed, type Profile } from '@dut/domain';
import { currentNotices, useNoticeItems } from '../notices/store';
import { useApp, useNav } from '../runtime';
import { useSchoolTime } from '../competitions/useSchoolTime';

export function useAffairs(watch = true) {
  const { seed, state } = useApp();
  const now = useSchoolTime(watch);
  const items = useNoticeItems(watch);
  const day = beijingDate(now),
    next = nextBoundary(now);
  // Typing or scrolling should not rescan the feed. Recompute on data or eligibility
  // changes, at Beijing midnight, and when a sub-day boundary is crossed.
  const events = useMemo(
    () => (watch ? campusAffairs(seed, items, state.profile, now) : []),
    [seed, items, state.profile, day, next, watch],
  );
  return { now, events };
}

export function liveAffairs(seed: Seed, profile: Profile, now: number) {
  return campusAffairs(seed, currentNotices(), profile, now);
}

export function useOpenAffair() {
  const nav = useNav();
  return (e: CampusAffair) => {
    if (e.source) nav.push('Entry', { entry: 'source:' + e.source.id });
    else if (e.eventId === registration.eventId) nav.push('CampusRaces', { only: [e.eventId] });
    else if (e.notice) nav.push('NoticeDetail', { id: e.notice.key });
  };
}
