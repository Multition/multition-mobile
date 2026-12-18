import { openBrowserAsync } from 'expo-web-browser';
import { Linking, Platform } from 'react-native';

import type { ProfileSchemas } from './api';
import { isEvidenceUrl } from './form';

export async function openCvLink(link: ProfileSchemas['CvDownloadLink'], demo: boolean) {
  if (!(Date.parse(link.expiresAt) > Date.now())) throw new Error('Expired CV link');
  if (demo && link.url === 'mock://sample-cv') return false;

  if (demo && Platform.OS === 'android' && /^(?:file|content):\/\//.test(link.url)) {
    const { startActivityAsync } = await import('expo-intent-launcher');
    let uri = link.url;
    if (uri.startsWith('file:')) {
      const { getContentUriAsync } = await import('expo-file-system/legacy');
      uri = await getContentUriAsync(uri);
    }
    await startActivityAsync('android.intent.action.VIEW', { data: uri, type: 'application/pdf', flags: 1 });
  } else if (demo && /^(?:blob|file):/.test(link.url)) {
    await Linking.openURL(link.url);
  } else {
    if (!isEvidenceUrl(link.url)) throw new Error('Invalid CV download link');
    await openBrowserAsync(link.url);
  }
  return true;
}
