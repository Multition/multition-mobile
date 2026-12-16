import { startActivityAsync } from 'expo-intent-launcher';
import { getContentUriAsync } from 'expo-file-system/legacy';
import { openBrowserAsync } from 'expo-web-browser';
import { Linking, Platform } from 'react-native';

import type { ProfileSchemas } from './api';

export async function openCvLink(link: ProfileSchemas['CvDownloadLink'], demo: boolean) {
  if (!(Date.parse(link.expiresAt) > Date.now())) throw new Error('Expired CV link');
  if (demo && link.url === 'mock://sample-cv') return false;

  if (demo && Platform.OS === 'android' && /^(?:file|content):\/\//.test(link.url)) {
    const uri = link.url.startsWith('file:') ? await getContentUriAsync(link.url) : link.url;
    await startActivityAsync('android.intent.action.VIEW', { data: uri, type: 'application/pdf', flags: 1 });
  } else if (demo && /^(?:blob|file):/.test(link.url)) {
    await Linking.openURL(link.url);
  } else {
    if (!link.url.startsWith('https://')) throw new Error('Invalid CV download link');
    await openBrowserAsync(link.url);
  }
  return true;
}
