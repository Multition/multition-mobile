import type { requestApiJson } from '@/lib/api';
import type { components, paths } from '@/types/generated/mvp-v1';

type Schemas = components['schemas'];

export type { Schemas as ProfileSchemas };
export type ProfileInput = Schemas['ProfileInput'];
export type CvFile = { uri: string; name: string; size: number; mimeType?: string; file?: File };

export type ProfileApi = {
  me(signal: AbortSignal): Promise<Schemas['Me']>;
  profile(userId: string, signal: AbortSignal): Promise<Schemas['Profile']>;
  saveProfile(body: ProfileInput): Promise<Schemas['Profile']>;
  uploadCv(file: CvFile, idempotencyKey: string): Promise<Schemas['CvMetadata']>;
  removeCv(cvId: string): Promise<void>;
  ownCvLink(): Promise<Schemas['CvDownloadLink']>;
};

type Request = <T>(
  template: keyof paths, parameters: Record<string, string>,
  options?: Parameters<typeof requestApiJson<T>>[1],
) => Promise<T>;

export function createProfileApi(request: Request): ProfileApi {
  return {
    me: (signal) => request('/v1/me', {}, { signal }),
    profile: (userId, signal) => request('/v1/profiles/{userId}', { userId }, { signal }),
    saveProfile: (body) => request('/v1/me/profile', {}, { method: 'PUT', body }),
    uploadCv: (file, idempotencyKey) => {
      const multipart = new FormData();
      // React Native FormData accepts a URI-backed part. Web uses the browser File.
      multipart.append('file', file.file ?? ({
        uri: file.uri, name: file.name, type: 'application/pdf',
      } as unknown as Blob));
      return request('/v1/me/cv', {}, { method: 'PUT', multipart, idempotencyKey });
    },
    removeCv: (cvId) => request('/v1/me/cv/{cvId}', { cvId }, { method: 'DELETE' }),
    ownCvLink: () => request('/v1/me/cv/download-link', {}, { method: 'POST' }),
  };
}
