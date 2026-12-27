import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useApplicationsSource } from '@/features/applications/source';

import type { Target } from './api';
import {
  ConversationScreen, ConversationsScreen, NotificationsScreen, OpeningScreen, RequestsScreen, RequestScreen,
} from './screens';

function single(value: string | string[] | undefined) {
  return typeof value === 'string' ? value : undefined;
}

function useMessagingNavigation() {
  const router = useRouter();
  return {
    back: () => router.canGoBack() ? router.back() : router.replace('/home'),
    open: ({ kind, id }: Target) => {
      switch (kind) {
        case 'CHAT_REQUEST': router.push({ pathname: '/messaging/request', params: { id } }); break;
        case 'CONVERSATION': router.push({ pathname: '/messaging/conversation', params: { id } }); break;
        case 'APPLICATION': router.push({ pathname: '/notifications/application', params: { id } }); break;
        case 'RECRUITMENT_POST': router.push({ pathname: '/notifications/recruitment-posts', params: { postId: id } }); break;
        case 'COMPETITION': router.push({ pathname: '/notifications/competitions', params: { competitionId: id } }); break;
        case 'TEAM': router.push({ pathname: '/notifications/team', params: { id } }); break;
      }
    },
  };
}

export function MessagingStack() {
  return <Stack screenOptions={{ headerShown: false, gestureEnabled: false }} />;
}

export function NotificationsRoute() {
  const { demo } = useApplicationsSource();
  return <NotificationsScreen key={String(demo?.role)} {...useMessagingNavigation()} />;
}

export function ConversationsRoute() {
  const { demo } = useApplicationsSource();
  const router = useRouter();
  return <ConversationsScreen key={String(demo?.role)} {...useMessagingNavigation()}
    requests={() => router.push('/messaging/requests')} />;
}

export function RequestsRoute() {
  const { demo } = useApplicationsSource();
  return <RequestsScreen key={String(demo?.role)} {...useMessagingNavigation()} />;
}

export function RequestRoute() {
  const id = single(useLocalSearchParams().id);
  const { demo } = useApplicationsSource();
  const router = useRouter();
  const { back } = useMessagingNavigation();
  const openConversation = useCallback((target: Target) => router.replace({
    pathname: '/messaging/conversation', params: { id: target.id },
  }), [router]);
  return <RequestScreen key={`${id}:${demo?.role}`} id={id} back={back} open={openConversation} />;
}

export function OpeningRoute() {
  const params = useLocalSearchParams();
  const recipientId = single(params.recipientId);
  const postId = single(params.postId);
  const { demo } = useApplicationsSource();
  const router = useRouter();
  const navigation = useMessagingNavigation();
  return <OpeningScreen key={`${recipientId}:${postId}:${demo?.role}`} recipientId={recipientId} postId={postId}
    back={navigation.back} open={(target) => {
      if (target.kind === 'CHAT_REQUEST') router.replace({ pathname: '/messaging/request', params: { id: target.id } });
      else if (target.kind === 'CONVERSATION') router.replace({ pathname: '/messaging/conversation', params: { id: target.id } });
    }} />;
}

export function ConversationRoute() {
  const params = useLocalSearchParams();
  const id = single(params.id);
  const teamId = single(params.teamId);
  const { demo } = useApplicationsSource();
  const router = useRouter();
  const { back } = useMessagingNavigation();
  return <ConversationScreen key={`${id}:${teamId}:${demo?.role}`} id={id} teamId={teamId} back={back}
    openTeam={(id) => router.push({ pathname: '/activity/team', params: { id, fromChat: '1' } })}
    notifications={() => router.navigate('/notifications')} home={() => router.navigate('/home')} />;
}
