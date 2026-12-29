import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import type { Preview, TeachingAttempt } from './protocol';
import { tutor, useTutor } from './session';

// The page owns the draft. This hook owns only the pending preview and its single
// request. A change of page, session, draft or problem revokes that exact record.
export function useTutorRequest(onReply: (record: Preview, text: string) => void) {
  const active = useTutor();
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const reviewed = useRef<Preview | undefined>(undefined);
  const running = useRef<Preview | undefined>(undefined);
  const reset = useCallback(() => {
    if (reviewed.current) tutor.discard(reviewed.current);
    if (running.current) tutor.cancel(running.current);
    reviewed.current = undefined;
    running.current = undefined;
    setPreview(undefined);
    setBusy(false);
    setError('');
  }, []);
  useFocusEffect(useCallback(() => () => reset(), [reset]));
  useEffect(reset, [active, reset]);
  function review(attempt: TeachingAttempt) {
    if (running.current) return;
    Keyboard.dismiss();
    reset();
    const result = tutor.review(attempt);
    if (typeof result === 'string') {
      setError(result);
      return;
    }
    reviewed.current = result;
    setPreview(result);
  }
  async function confirm() {
    if (running.current || !preview || preview !== reviewed.current) return;
    const record = preview;
    running.current = record;
    setBusy(true);
    const result = await tutor.confirm(record);
    if (running.current !== record || tutor.current() !== record.target) return;
    running.current = undefined;
    reviewed.current = undefined;
    setBusy(false);
    setPreview(undefined);
    if (!result.ok) setError(result.error);
    else onReply(record, result.text);
  }
  function cancel() {
    const waiting = !!running.current;
    reset();
    if (waiting) setError('已停止等待，请在服务商核对用量。');
  }
  const confirmation =
    preview && preview.target === active
      ? { preview, busy, onCancel: cancel, onConfirm: () => void confirm() }
      : undefined;
  return { active, review, reset, busy, error, confirmation };
}
