import { File, Paths } from 'expo-file-system';
import { useState } from 'react';
import { Platform } from 'react-native';

import { useApplicationsSource } from '@/features/applications/source';
import { useAuth } from '@/features/auth/auth-provider';

function readDraft<T>(name: string): T | undefined {
  try {
    const file = Platform.OS === 'web' ? undefined : new File(Paths.document, name);
    const data = file ? (file.exists ? file.textSync() : null) : localStorage.getItem(name);
    return data ? JSON.parse(data) as T : undefined;
  } catch {
    return undefined;
  }
}

function writeDraft<T>(name: string, value?: T) {
  if (Platform.OS === 'web') {
    if (value === undefined) localStorage.removeItem(name);
    else localStorage.setItem(name, JSON.stringify(value));
    return;
  }
  const file = new File(Paths.document, name);
  if (value === undefined) {
    if (file.exists) file.delete();
    return;
  }
  if (!file.exists) file.create();
  file.write(JSON.stringify(value));
}

export function useRecruitmentDraft<T>(scope: string) {
  const { userId } = useAuth();
  const { demo } = useApplicationsSource();
  const owner = demo ? `demo-${demo.role}` : userId;
  const name = owner && `recruitment-v1-${encodeURIComponent(`${owner}:${scope}`)}.json`;
  const [stored, setStored] = useState(() => name ? readDraft<T>(name) : undefined);
  const [storageFailed, setStorageFailed] = useState(false);

  function save(value?: T) {
    setStored(value);
    try {
      if (name) writeDraft(name, value);
      setStorageFailed(false);
    } catch {
      setStorageFailed(true);
    }
  }

  return { stored, save, storageFailed };
}
