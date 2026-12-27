import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler } from 'react-native';

import { LoadState, Page } from '@/features/applications/ui';
import { useAuth } from '@/features/auth/auth-provider';
import { usesMockDiscovery } from '@/features/discovery/source';

import { useAccount } from './account';
import type { ProfileSchemas } from './api';
import { emptyProfile } from './form';
import { CvScreen, EvidenceFormScreen, InterestsScreen, PrivacyScreen, ProfileFormScreen, ProfileSaved } from './screens';
import { useProfileForm } from './view-models';

type Stage = { screen: 'interests' | 'form' } | { screen: 'evidence'; index?: number };

function ProfileFlow({ profile, onboarding, leave, manageCv, exitError, exiting }: {
  profile?: ProfileSchemas['Profile']; onboarding: boolean; leave?: () => void; manageCv?: () => void;
  exitError?: string | null; exiting?: boolean;
}) {
  const vm = useProfileForm(profile?.data ?? emptyProfile);
  const [stage, setStage] = useState<Stage>({ screen: onboarding ? 'interests' : 'form' });
  const [saved, setSaved] = useState(false);
  const [editingInterests, setEditingInterests] = useState(false);
  const { update } = useAccount();

  const back = useCallback(() => {
    if (stage.screen === 'evidence' || editingInterests) {
      setStage({ screen: 'form' });
      setEditingInterests(false);
    } else if (onboarding && stage.screen === 'form') {
      setStage({ screen: 'interests' });
    } else {
      if (!exiting) leave?.();
    }
  }, [editingInterests, exiting, leave, onboarding, stage.screen]);

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (vm.pending) return true;
      if (stage.screen === 'form' && !onboarding) return false;
      if (stage.screen === 'interests' && onboarding && !editingInterests && !leave) return false;
      back();
      return true;
    });
    return () => subscription.remove();
  }, [back, onboarding, stage.screen, vm.pending, editingInterests, leave]));

  if (stage.screen === 'interests') {
    const firstStep = onboarding && !editingInterests;
    return <InterestsScreen initial={vm.data.interests} onboarding={firstStep} standalone={onboarding}
      error={firstStep ? exitError : undefined} disabled={firstStep && exiting}
      back={firstStep && !leave ? undefined : back} submit={(interests) => {
        vm.update('interests', interests);
        setStage({ screen: 'form' });
        setEditingInterests(false);
      }} />;
  }
  if (stage.screen === 'evidence') {
    const index = stage.index;
    return <EvidenceFormScreen manageCv={manageCv} standalone={onboarding}
      initial={index === undefined ? undefined : vm.data.evidence[index]}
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
        const saved = await vm.save();
        if (!saved) return;
        update({ profile: saved });
        if (!onboarding) setSaved(true);
      }} />
    {saved && <ProfileSaved close={() => setSaved(false)} view={() => { setSaved(false); leave?.(); }} />}
  </>;
}

export function OnboardingRoute() {
  const auth = useAuth();
  return <ProfileFlow onboarding leave={usesMockDiscovery ? undefined : () => void auth.signOut()}
    exitError={usesMockDiscovery ? undefined : auth.error} exiting={!usesMockDiscovery && auth.busy} />;
}

export function EditProfileRoute() {
  const router = useRouter();
  const account = useAccount();
  const back = () => router.dismissTo('/activity');
  if (!account.me?.profile) {
    return <Page title="Chỉnh sửa hồ sơ" back={back}>
      <LoadState query={account} empty="Chưa có hồ sơ." />
    </Page>;
  }
  return <ProfileFlow key={account.me.userId} profile={account.me.profile} onboarding={false}
    leave={back} manageCv={() => router.push('/activity/cv')} />;
}

export function CvRoute() {
  const router = useRouter();
  const navigation = useNavigation();
  return <CvScreen back={() => {
    if ((navigation.getState()?.index ?? 0) > 0) navigation.goBack();
    else router.replace('/activity');
  }} />;
}

export function PrivacyRoute() {
  const router = useRouter();
  return <PrivacyScreen back={() => router.dismissTo('/activity')} />;
}
