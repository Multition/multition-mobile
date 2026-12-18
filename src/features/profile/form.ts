import type { ProfileInput, ProfileSchemas } from './api';

export const emptyProfile: ProfileInput = {
  displayName: '', school: null, bio: null, desiredRole: null, goal: null, availability: null,
  interests: [], skills: [], evidence: [],
};

export const interestChoices = [
  ['TECHNOLOGY', 'Công nghệ', '💻'], ['BUSINESS', 'Kinh doanh', '💼'],
  ['MARKETING', 'Marketing', '📣'], ['DESIGN', 'Thiết kế', '🎨'],
  ['FINANCE', 'Tài chính', '💰'], ['ENVIRONMENT', 'Môi trường', '🌱'],
  ['OTHER', 'Khác', '🤝'],
] as const satisfies readonly (readonly [ProfileSchemas['Category'], string, string])[];

export const participationLabels: Record<ProfileSchemas['ParticipationMode'], string> = {
  ONLINE: 'Trực tuyến', IN_PERSON: 'Trực tiếp', HYBRID: 'Kết hợp',
};

export const evidenceLabels: Record<ProfileSchemas['ProfileEvidence']['kind'], string> = {
  PORTFOLIO: 'Portfolio', GITHUB: 'GitHub', PROJECT: 'Dự án', ACHIEVEMENT: 'Thành tích',
};

export function isEvidenceUrl(value: string) {
  try {
    const url = new URL(value);
    return value.startsWith('https://') && url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}
