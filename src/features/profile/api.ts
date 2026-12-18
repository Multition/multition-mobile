import type { DocumentPickerAsset } from 'expo-document-picker';

import type { MvpRequest } from '@/lib/api';
import type { components } from '@/types/generated/mvp-v1';

type Schemas = components['schemas'];
export type { Schemas as ProfileSchemas };
export type ProfileInput = Schemas['ProfileInput'];
export type Profile = Schemas['Profile'];
export type Me = Schemas['Me'];
export type CvMetadata = Schemas['CvMetadata'];
export type CvFile = DocumentPickerAsset;

export const MAX_CV_BYTES = 5_000_000;

export type ProfileApi = {
  me(signal: AbortSignal): Promise<Me>;
  profile(userId: string, signal: AbortSignal): Promise<Profile>;
  saveProfile(input: ProfileInput): Promise<Profile>;
  uploadCv(file: CvFile, key: string): Promise<CvMetadata>;
  removeCv(cvId: string): Promise<void>;
  myCvLink(): Promise<Schemas['CvDownloadLink']>;
};

export function createProfileApi(request: MvpRequest): ProfileApi {
  return {
    me: (signal) => request('/v1/me', {}, { signal, operation: 'current-user' }),
    profile: (userId, signal) => request('/v1/profiles/{userId}', { userId }, { signal, operation: 'profile' }),
    saveProfile: (body) => request('/v1/me/profile', {}, { method: 'PUT', body, operation: 'profile' }),
    uploadCv: (asset, idempotencyKey) => {
      const body = new FormData();
      if (asset.file) {
        const pdf = asset.file.type === 'application/pdf' ? asset.file
          : new Blob([asset.file], { type: 'application/pdf' });
        body.append('file', pdf, asset.name);
      } else {
        // React Native represents a native file part with a URI, name and MIME type.
        body.append('file', { uri: asset.uri, name: asset.name, type: 'application/pdf' } as unknown as Blob);
      }
      return request('/v1/me/cv', {}, { method: 'PUT', body, idempotencyKey, timeoutMs: 60_000, operation: 'profile' });
    },
    removeCv: (cvId) => request('/v1/me/cv/{cvId}', { cvId }, { method: 'DELETE', operation: 'profile' }),
    myCvLink: () => request('/v1/me/cv/download-link', {}, { method: 'POST', operation: 'profile' }),
  };
}
