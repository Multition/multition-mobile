import { uuid } from 'expo-modules-core';
import { useRef, useState } from 'react';

import { useApplicationsSource } from '@/features/applications/source';
import { uncertain, useMyProfileViewModel, useOperation } from '@/features/applications/view-models';

import { useAccount } from './account';
import { MAX_CV_BYTES, type CvFile, type ProfileInput, type ProfileSchemas } from './api';
import { openCvLink } from './cv';
import { isEvidenceUrl } from './form';

type Evidence = ProfileSchemas['ProfileEvidence'];
type CvAttempt = { file: CvFile; key: string; startedAt?: number };

export function useProfileForm(initial: ProfileInput) {
  const { api } = useApplicationsSource();
  const [data, setData] = useState(initial);
  const [skillsText, setSkillsText] = useState(initial.skills.join(', '));
  const [minHours, setMinHours] = useState(initial.availability?.minHoursPerWeek.toString() ?? '');
  const [maxHours, setMaxHours] = useState(initial.availability?.maxHoursPerWeek.toString() ?? '');
  const [mode, setMode] = useState(initial.availability?.mode ?? 'HYBRID');
  const [showErrors, setShowErrors] = useState(false);
  const operation = useOperation();
  const update = <K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) => {
    setData((old) => ({ ...old, [key]: value }));
  };
  const skills = [...new Set(skillsText.split(',').map((skill) => skill.trim()).filter(Boolean))];
  const displayName = data.displayName.trim();
  const hasHours = minHours.trim() !== '' || maxHours.trim() !== '';
  const min = Number(minHours);
  const max = Number(maxHours);
  const invalidHours = hasHours && (!/^\d{1,3}$/.test(minHours) || !/^\d{1,3}$/.test(maxHours) || min > max || max > 168);
  const errors = {
    displayName: !displayName ? 'Nhập tên hiển thị của bạn.' : undefined,
    skills: skills.length > 12 || skills.some((skill) => [...skill].length > 48)
      ? 'Dùng tối đa 12 kỹ năng, mỗi kỹ năng tối đa 48 ký tự.' : undefined,
    hours: invalidHours ? 'Nhập hai mốc từ 0 đến 168 giờ. Mức tối đa phải bằng hoặc lớn hơn mức tối thiểu.' : undefined,
  };
  const hasErrors = !!(errors.displayName || errors.skills || errors.hours);

  async function save() {
    setShowErrors(hasErrors);
    if (hasErrors) return;
    const result = await operation.run(() => api.saveProfile({
      ...data, displayName, skills,
      school: data.school?.trim() || null, bio: data.bio?.trim() || null,
      desiredRole: data.desiredRole?.trim() || null, goal: data.goal?.trim() || null,
      availability: hasHours ? { mode, minHoursPerWeek: min, maxHoursPerWeek: max } : null,
    }));
    return result && 'data' in result ? result.data : undefined;
  }

  return { data, update, skillsText, setSkillsText, skills, minHours, setMinHours, maxHours, setMaxHours,
    mode, setMode, errors, validation: showErrors && hasErrors ? errors : undefined, save,
    pending: operation.pending, failure: operation.failure };
}

export function useEvidenceForm(initial?: Evidence) {
  const [draft, setDraft] = useState<Evidence>(initial ?? { kind: 'PORTFOLIO', label: '', url: '', description: null });
  const [invalid, setInvalid] = useState(false);
  return {
    draft, invalid,
    update: (fields: Partial<Evidence>) => {
      setDraft((current) => ({ ...current, ...fields }));
      setInvalid(false);
    },
    submit: () => {
      const label = draft.label.trim();
      const url = draft.url.trim();
      if (!label || !isEvidenceUrl(url)) {
        setInvalid(true);
        return;
      }
      return { ...draft, label, url, description: draft.description?.trim() || null };
    },
  };
}

export function useCvViewModel() {
  const me = useMyProfileViewModel(true);
  return useCvActions(me);
}

export function useCvActions(me: ReturnType<typeof useMyProfileViewModel>) {
  const { api, demo } = useApplicationsSource();
  const { update } = useAccount();
  const operation = useOperation(me.retry);
  const [attempt, setAttempt] = useState<CvAttempt>();
  const [issue, setIssue] = useState<string>();
  const [picking, setPicking] = useState(false);
  const pickerLock = useRef(false);

  function clear() {
    if (attempt && attempt.startedAt === undefined && attempt.file.uri.startsWith('blob:')) {
      URL.revokeObjectURL?.(attempt.file.uri);
    }
    setAttempt(undefined);
    setIssue(undefined);
    operation.clearError();
  }

  async function choose() {
    if (pickerLock.current || operation.pending) return;
    pickerLock.current = true;
    setPicking(true);
    try {
      const { getDocumentAsync } = await import('expo-document-picker');
      const result = await getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: false, base64: false });
      if (result.canceled) return;
      clear();
      const file = result.assets[0];
      if (!file.name.toLowerCase().endsWith('.pdf') ||
        (file.mimeType && !['application/pdf', 'application/octet-stream'].includes(file.mimeType))) {
        setIssue('Hãy chọn tệp PDF.');
        return;
      }
      if (file.size !== undefined && (file.size <= 0 || file.size > MAX_CV_BYTES)) {
        setIssue('Hãy chọn PDF có dung lượng từ 1 đến 5.000.000 byte.');
        return;
      }
      setAttempt({ file, key: uuid.v4() });
    } catch {
      setIssue('Không thể chọn tệp. Hãy thử lại.');
    } finally {
      pickerLock.current = false;
      setPicking(false);
    }
  }

  async function upload() {
    if (!attempt || pickerLock.current) return;
    if (attempt.startedAt !== undefined && Date.now() - attempt.startedAt >= 24 * 60 * 60 * 1000) {
      clear();
      me.retry();
      setIssue('Phiên thử lại đã hết hạn. Hãy kiểm tra CV hiện tại rồi chọn tệp lại.');
      return;
    }
    const result = await operation.run(() => {
      setAttempt({ ...attempt, startedAt: attempt.startedAt ?? Date.now() });
      return api.uploadCv(attempt.file, attempt.key);
    });
    if (result && 'data' in result) {
      update({ cv: result.data });
      setAttempt(undefined);
    } else if (result && !uncertain(result.cause)) {
      setAttempt(undefined);
    }
  }

  return {
    me, attempt, issue, pending: operation.pending || picking, uploading: operation.pending && !!attempt,
    failure: operation.failure, choose, clear, upload,
    remove: (id: string) => operation.run(async () => {
      await api.removeCv(id);
      const account = await api.me(new AbortController().signal).catch(() => undefined);
      if (account) update({ cv: account.cv });
    }),
    open: () => operation.run(async () => {
      const opened = await openCvLink(await api.myCvLink(), Boolean(demo));
      if (!opened) setIssue('CV mẫu dùng để minh họa. Hãy tải lên PDF để mở tệp.');
    }, { refreshOnSuccess: false }),
  };
}
