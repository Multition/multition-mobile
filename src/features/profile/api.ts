import type { DocumentPickerAsset } from 'expo-document-picker';

import { ApiError, type MvpRequest } from '@/lib/api';
import type { components } from '@/types/generated/mvp-v1';

type Schemas = components['schemas'];
export type { Schemas as ProfileSchemas };
export type ProfileInput = Schemas['ProfileInput'];
export type Profile = Schemas['Profile'];
export type Me = Schemas['Me'];
export type CvMetadata = Schemas['CvMetadata'];
export type CvFile = DocumentPickerAsset;

export const MAX_CV_BYTES = 5_000_000;
const pdfMimeType = 'application/pdf';

async function nativeCvMultipart(asset: CvFile) {
  const { File } = await import('expo-file-system');
  const { uuid } = await import('expo-modules-core');
  const file = new File(asset.uri);
  if (file.size > MAX_CV_BYTES) throw new ApiError(413, 'PAYLOAD_TOO_LARGE');
  const contents = await file.bytes();
  if (contents.byteLength > MAX_CV_BYTES) throw new ApiError(413, 'PAYLOAD_TOO_LARGE');
  if (contents.byteLength === 0) throw new ApiError(422, 'VALIDATION_FAILED');

  // Expo fetch accepts binary bodies. Write the filename as UTF-8 for the API's multipart parser.
  const name = asset.name.replace(/[\\/]/g, '_').replace(/\r/g, '%0D').replace(/\n/g, '%0A').replace(/"/g, '%22');
  const boundary = `multition-${uuid.v4()}`;
  const encoder = new TextEncoder();
  const start = encoder.encode(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\n` +
      `Content-Type: ${pdfMimeType}\r\n\r\n`,
  );
  const end = encoder.encode(`\r\n--${boundary}--\r\n`);
  const bytes = new Uint8Array(start.length + contents.length + end.length);
  bytes.set(start);
  bytes.set(contents, start.length);
  bytes.set(end, start.length + contents.length);
  return { bytes, boundary };
}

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
    uploadCv: async (asset, idempotencyKey) => {
      const options = { method: 'PUT', idempotencyKey, timeoutMs: 60_000, operation: 'profile' } as const;
      if (!asset.file) {
        const multipart = await nativeCvMultipart(asset);
        return request('/v1/me/cv', {}, { ...options, multipart });
      }
      const body = new FormData();
      const pdf = asset.file.type === pdfMimeType ? asset.file : new Blob([asset.file], { type: pdfMimeType });
      body.append('file', pdf, asset.name);
      return request('/v1/me/cv', {}, { ...options, body });
    },
    removeCv: (cvId) => request('/v1/me/cv/{cvId}', { cvId }, { method: 'DELETE', operation: 'profile' }),
    myCvLink: () => request('/v1/me/cv/download-link', {}, { method: 'POST', operation: 'profile' }),
  };
}
