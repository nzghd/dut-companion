import { beijingDate, type Profile } from '@dut/domain';
import type { Notice } from './model';
import { registration, editionFor, evidenceStatus, phase, recommended } from './editions';
export { registration } from './editions';

export function isRegistration(n: Notice) {
  return editionFor(n) === registration;
}

export function verifiedRegistration(n: Notice | undefined) {
  return !!n && isRegistration(n) && evidenceStatus(n) === 'verified';
}

export function programmingStatus(profile: Profile, now: number, verified = true) {
  if (!verified || beijingDate(now) < registration.publishedOn) return 'unverified';
  if (now >= registration.deadline) return 'closed';
  if (profile.cohort !== null && (profile.cohort < 2024 || profile.cohort > 2026)) return 'outside';
  if (profile.cohort === null || profile.campus === 'unknown') return 'incomplete';
  return 'candidate';
}

export function programmingScope(profile: Profile, now: number, verified = true) {
  return {
    closed: '报名已截止',
    outside: '入学年级不符',
    incomplete: '校区或年级待确认',
    unverified: '报名信息待复核，请查看校方原文',
    candidate: '校区和年级相符，请确认全日制本科生身份',
  }[programmingStatus(profile, now, verified)];
}

export function reviewDate(today: string, now: number) {
  if (today > registration.day || today < registration.publishedOn) return '';
  return recommended(registration, now);
}

export function activeDue(n: Notice, today: string, now: number) {
  if (n.archived || n.multiple || !n.due || n.due < today) return false;
  const edition = editionFor(n);
  if (edition)
    return (
      evidenceStatus(n) === 'verified' &&
      today >= edition.publishedOn &&
      phase(edition, now) === 'active'
    );
  return true;
}
