import { deadlineLabel, parseVietnamDeadline } from '@/lib/vietnam-date';

import { isEvidenceUrl } from '../profile/form';
import { integer } from '../recruitment/form';

import type { CompetitionCorrections, Review } from './api';

type TextFields = 'title' | 'organizerName' | 'officialUrl' | 'description' | 'coverImageUrl' | 'locationLabel' |
  'registrationDeadlineAt' | 'minTeamSize' | 'maxTeamSize';

export type ReviewDraft = Record<TextFields, string> & Pick<Review, 'category' | 'mode' | 'featured'>;

export function createReviewDraft(record: Review): ReviewDraft {
  return {
    title: record.title,
    organizerName: record.organizerName,
    officialUrl: record.officialUrl,
    description: record.description,
    coverImageUrl: record.coverImageUrl ?? '',
    locationLabel: record.locationLabel ?? '',
    registrationDeadlineAt: record.registrationDeadlineAt ? deadlineLabel(record.registrationDeadlineAt) : '',
    minTeamSize: record.minTeamSize?.toString() ?? '',
    maxTeamSize: record.maxTeamSize?.toString() ?? '',
    category: record.category,
    mode: record.mode,
    featured: record.featured,
  };
}

function teamSize(value: string) {
  if (!value.trim()) return null;
  const result = integer(value);
  if (!Number.isInteger(result) || result < 1 || result > 2_147_483_647) {
    throw new Error('Quy mô đội phải là số nguyên dương hợp lệ.');
  }
  return result;
}

export function competitionChanges(draft: ReviewDraft, record: Review): CompetitionCorrections {
  const originalDay = record.registrationDeadlineAt ? deadlineLabel(record.registrationDeadlineAt) : '';
  const day = draft.registrationDeadlineAt.trim();
  const registrationDeadlineAt = day === originalDay ? record.registrationDeadlineAt : day ? parseVietnamDeadline(day) : null;
  const title = draft.title.trim();
  const organizerName = draft.organizerName.trim();
  const officialUrl = draft.officialUrl.trim();
  const coverImageUrl = draft.coverImageUrl.trim() || null;
  const minTeamSize = teamSize(draft.minTeamSize);
  const maxTeamSize = teamSize(draft.maxTeamSize);

  if (!title || !organizerName) throw new Error('Nhập tên cuộc thi và đơn vị tổ chức.');
  if (!isEvidenceUrl(officialUrl)) throw new Error('Nhập liên kết HTTPS hợp lệ cho nguồn chính thức.');
  if (coverImageUrl && !isEvidenceUrl(coverImageUrl)) throw new Error('Nhập liên kết HTTPS hợp lệ cho ảnh bìa.');
  if (registrationDeadlineAt === undefined) throw new Error('Nhập ngày hợp lệ theo dạng DD/MM/YYYY.');
  if (minTeamSize !== null && maxTeamSize !== null && minTeamSize > maxTeamSize) {
    throw new Error('Quy mô tối thiểu không được lớn hơn tối đa.');
  }

  const values: CompetitionCorrections = {
    title, organizerName, officialUrl, coverImageUrl, minTeamSize, maxTeamSize, registrationDeadlineAt,
    category: draft.category, mode: draft.mode, featured: draft.featured,
    description: draft.description.trim(), locationLabel: draft.locationLabel.trim() || null,
  };
  return Object.fromEntries(Object.entries(values).filter(([key, value]) => record[key as keyof CompetitionCorrections] !== value));
}
