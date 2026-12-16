import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler } from 'react-native';

import { LoadState, Page } from '@/features/applications/ui';
import { useApplicationsSource } from '@/features/applications/source';
import { useAuth } from '@/features/auth/auth-provider';
import { useResource } from '@/features/discovery/queries';
import { usesMockDiscovery } from '@/features/discovery/source';

import type { ProfileSchemas } from './api';
import { emptyProfile } from './form';
import { CvScreen, EvidenceFormScreen, InterestsScreen, PrivacyScreen, ProfileFormScreen, ProfileSaved } from './screens';
import { useProfileSession } from './session';
import { useProfileForm } from './view-models';

type Stage = { screen: 'interests' | 'form' } | { screen: 'evidence'; index?: number };

function ProfileFlow({ profile, onboarding, leave, manageCv }: {
  profile?: ProfileSchemas['Profile']; onboarding: boolean; leave?: () => void; manageCv?: () => void;
}) {
  const vm = useProfileForm(profile?.data ?? emptyProfile);
  const [stage, setStage] = useState<Stage>({ screen: onboarding ? 'interests' : 'form' });
  const [saved, setSaved] = useState(false);
  const [editingInterests, setEditingInterests] = useState(false);
  const session = useProfileSession();

  const back = useCallback(() => {
    if (stage.screen === 'evidence' || editingInterests) {
      setStage({ screen: 'form' });
      setEditingInterests(false);
    } else if (onboarding && stage.screen === 'form') {
      setStage({ screen: 'interests' });
    } else {
      leave?.();
    }
  }, [editingInterests, leave, onboarding, stage.screen]);

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (vm.pending) return true;
      if (stage.screen === 'form' && !onboarding) return false;
      back();
      return true;
    });
    return () => subscription.remove();
  }, [back, onboarding, stage.screen, vm.pending]));

  if (stage.screen === 'interests') {
    const firstStep = onboarding && !editingInterests;
    return <InterestsScreen initial={vm.data.interests} onboarding={firstStep}
      back={firstStep && !leave ? undefined : back} submit={(interests) => {
        vm.update('interests', interests);
        setStage({ screen: 'form' });
        setEditingInterests(false);
      }} />;
  }
  if (stage.screen === 'evidence') {
    const index = stage.index;
    return <EvidenceFormScreen manageCv={manageCv} initial={index === undefined ? undefined : vm.data.evidence[index]}
      back={back} remove={index === undefined ? undefined : () => {
        vm.update('evidence', vm.data.evidence.filter((_, position) => position !== index));
        back();
      }} save={(entry) => {
        vm.update('evidence', index === undefined ? [...vm.data.evidence, entry]
          : vm.data.evidence.map((item, position) => position === index ? entry : item));
        back();
      }} />;
  }

  return <>
    <ProfileFormScreen vm={vm} onboarding={onboarding} avatarUrl={profile?.avatarUrl ?? null}
      back={back} interests={() => { setEditingInterests(true); setStage({ screen: 'interests' }); }}
      evidence={(index) => setStage({ screen: 'evidence', index })}
      cv={manageCv} save={async () => {
        if (!await vm.save()) return;
        if (onboarding) session.complete();
        else setSaved(true);
      }} />
    {saved && <ProfileSaved close={() => setSaved(false)} view={() => { setSaved(false); leave?.(); }} />}
  </>;
}

export function OnboardingRoute() {
  const auth = useAuth();
  return <ProfileFlow onboarding leave={usesMockDiscovery ? undefined : () => void auth.signOut()} />;
}

export function EditProfileRoute() {
  const router = useRouter();
  const { api } = useApplicationsSource();
  const me = useResource(api.me);
  const back = () => router.dismissTo('/activity');
  if (me.result.status !== 'ready' || !me.result.data.profile) {
    return <Page title="Chỉnh sửa hồ sơ" back={back}>
      <LoadState query={me} empty="Chưa có hồ sơ." />
    </Page>;
  }
  return <ProfileFlow key={me.result.data.userId} profile={me.result.data.profile} onboarding={false}
    leave={back} manageCv={() => router.push('/activity/cv')} />;
}

export function CvRoute() {
  const router = useRouter();
  return <CvScreen back={() => router.canGoBack() ? router.back() : router.replace('/activity')} />;
}

export function PrivacyRoute() {
  const router = useRouter();
  return <PrivacyScreen back={() => router.dismissTo('/activity')} />;
}
