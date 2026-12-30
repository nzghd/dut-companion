import { useMemo } from 'react';
import { beijingDate } from '@dut/domain';
import { planFor } from '@dut/content/src/notices/actions';
import {
  isRegistration,
  programmingScope,
  programmingStatus,
  registration,
  verifiedRegistration,
} from '@dut/content/src/notices/registration';
import { useNav, useApp } from '../runtime';
import { matchNotice, useNoticeItems } from '../notices/store';
import { useSchoolTime } from './useSchoolTime';
import { isReviewTask } from './registration';

export function currentRegistration() {
  return matchNotice(registration.origin.slice(7));
}

export function useRegistration(watch = true) {
  const { clock, state, notify } = useApp();
  const nav = useNav();
  const now = useSchoolTime(watch);
  const items = useNoticeItems(watch);
  const notice = useMemo(() => (watch ? items.find(isRegistration) : undefined), [items, watch]);
  const verified = verifiedRegistration(notice);
  const status = programmingStatus(state.profile, now, verified);
  const scope = programmingScope(state.profile, now, verified);
  const existing = watch ? state.tasks.find(isReviewTask) : undefined;

  function openReview() {
    if (existing) {
      nav.push('Editor', { taskId: existing.id });
      return;
    }
    // Recheck at the tap as well as the render. A backgrounded app can miss the timer.
    const at = clock.now();
    const live = currentRegistration();
    const ok = verifiedRegistration(live);
    if (!live || programmingStatus(state.profile, at, ok) !== 'candidate') {
      notify(programmingScope(state.profile, at, ok));
      return;
    }
    nav.push('Editor', planFor(live, beijingDate(at), at));
  }

  return { status, scope, verified, now, existing, openReview };
}
