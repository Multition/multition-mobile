import type { EditPostInput, ManagedPost, PublishPostInput } from '@/features/applications/api';
import { deadlineLabel, parseVietnamDeadline, registrationClosed } from '@/lib/vietnam-date';
import type { components } from '@/types/generated/mvp-v1';

type Schemas = components['schemas'];
export type PostInput = PublishPostInput['post'];
export type Proposal = Schemas['CompetitionProposalInput'];

export type PostFields = {
  role: string; slots: string; description: string; skills: string; goal: string;
  mode: PostInput['commitment']['mode']; minHours: string; maxHours: string; deadline: string;
};

export type FieldErrors = Partial<Record<Exclude<keyof PostFields, 'mode' | 'minHours' | 'maxHours'> |
  'hours' | 'team' | 'teamName' | 'teamSize' | 'competition' | 'proposalTitle' | 'organizerName' | 'officialUrl', string>>;

export const blankPost: PostFields = {
  role: '', slots: '1', description: '', skills: '', goal: '', mode: 'ONLINE',
  minHours: '', maxHours: '', deadline: '',
};

export function integer(value: string) {
  if (!/^\d+$/.test(value.trim())) return NaN;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : NaN;
}

export function existingFields(post: ManagedPost): PostFields {
  return {
    role: post.role, slots: String(post.slotsTotal), description: post.description,
    skills: post.requiredSkills.join(', '), goal: post.goal ?? '', mode: post.commitment.mode,
    minHours: String(post.commitment.minHoursPerWeek), maxHours: String(post.commitment.maxHoursPerWeek),
    deadline: deadlineLabel(post.closesAt),
  };
}

// Only replay the user's edits. A refresh can shorten the deadline or lock the role.
export function mergePostDraft(current: ManagedPost, base: PostFields, draft: PostFields) {
  const fields = existingFields(current);
  for (const key of Object.keys(fields) as (keyof PostFields)[]) {
    if (current.hasApplications && (key === 'role' || key === 'slots')) continue;
    if (draft[key] !== base[key]) Object.assign(fields, { [key]: draft[key] });
  }
  return fields;
}

function validText(value: string, max: number) {
  return value.length > 0 && Array.from(value).length <= max;
}

export function parsePost(fields: PostFields, available: number | undefined, {
  original, locked = false, registrationDeadline,
}: { original?: ManagedPost; locked?: boolean; registrationDeadline?: string | null } = {}):
  { post: PostInput } | { errors: FieldErrors } {
  const role = locked && original ? original.role : fields.role.trim();
  const slotsTotal = locked && original ? original.slotsTotal : integer(fields.slots);
  const description = fields.description.trim();
  const requiredSkills = fields.skills === original?.requiredSkills.join(', ') ? original.requiredSkills
    : [...new Set(fields.skills.split(',').map((skill) => skill.trim()).filter(Boolean))];
  const goal = fields.goal.trim() || null;
  const minHoursPerWeek = integer(fields.minHours);
  const maxHoursPerWeek = integer(fields.maxHours);
  let closesAt = original && fields.deadline.trim() === deadlineLabel(original.closesAt)
    ? original.closesAt : parseVietnamDeadline(fields.deadline);

  const errors: FieldErrors = {};
  if (!validText(role, 80)) errors.role = 'Nhập vai trò tuyển, tối đa 80 ký tự.';
  if (!(slotsTotal >= 1)) errors.slots = 'Chọn ít nhất một suất.';
  else if (available !== undefined && slotsTotal !== original?.slotsTotal && slotsTotal > available) {
    errors.slots = available > 0 ? `Chọn tối đa ${available} suất.` : 'Đội đã dùng hết số suất có thể tuyển.';
  }
  if (!validText(description, 3000)) errors.description = 'Nhập mô tả công việc, tối đa 3.000 ký tự.';
  if (requiredSkills.length > 12 || requiredSkills.some((skill) => !validText(skill, 48))) {
    errors.skills = 'Nhập tối đa 12 kỹ năng, mỗi kỹ năng tối đa 48 ký tự.';
  }
  if (goal && !validText(goal, 300)) errors.goal = 'Mục tiêu tối đa 300 ký tự.';
  if (!(minHoursPerWeek >= 0 && maxHoursPerWeek >= minHoursPerWeek && maxHoursPerWeek <= 168)) {
    errors.hours = 'Nhập đủ hai mốc từ 0 đến 168 giờ. Mức tối đa phải bằng hoặc lớn hơn mức tối thiểu.';
  }
  if (registrationClosed(registrationDeadline)) {
    return { errors: { ...errors, deadline: 'Cuộc thi đã hết hạn đăng ký.' } };
  }
  if (closesAt && registrationDeadline && Date.parse(closesAt) > Date.parse(registrationDeadline)) {
    if (deadlineLabel(closesAt) !== deadlineLabel(registrationDeadline)) {
      return { errors: { ...errors, deadline: `Chọn ngày không sau hạn đăng ký ${deadlineLabel(registrationDeadline)}.` } };
    }
    // Day-only picker: the final day ends at the official registration instant.
    closesAt = registrationDeadline;
  }
  if (!closesAt || Date.parse(closesAt) <= Date.now()) {
    return { errors: { ...errors, deadline: 'Chọn hạn nhận đơn từ hôm nay trở đi.' } };
  }
  if (Object.keys(errors).length) return { errors };

  return { post: { role, slotsTotal, description, requiredSkills, goal, closesAt,
    commitment: { mode: fields.mode, minHoursPerWeek, maxHoursPerWeek } } };
}

export function parseProposal(proposal: Proposal): { proposal: Proposal } | { errors: FieldErrors } {
  const title = proposal.title.trim();
  const organizerName = proposal.organizerName.trim();
  const officialUrl = proposal.officialUrl.trim();
  const errors: FieldErrors = {};
  if (!validText(title, 160)) errors.proposalTitle = 'Nhập tên cuộc thi, tối đa 160 ký tự.';
  if (!validText(organizerName, 160)) errors.organizerName = 'Nhập ban tổ chức, tối đa 160 ký tự.';
  let url: URL | undefined;
  try {
    url = new URL(officialUrl);
  } catch { /* Shown next to the source field. */ }
  if (!officialUrl.startsWith('https://') || !validText(officialUrl, 2048) || !url?.hostname ||
    url.username || url.password || !validText(url.href, 2048)) {
    return { errors: { ...errors, officialUrl: 'Nhập link HTTPS từ nguồn chính thức của cuộc thi.' } };
  }
  return Object.keys(errors).length ? { errors } : { proposal: { ...proposal, title, organizerName, officialUrl: url.href } };
}

export function postChanges(post: PostInput, original: ManagedPost, locked: boolean): EditPostInput {
  const changes: EditPostInput = {};
  if (!locked && post.role !== original.role) changes.role = post.role;
  if (!locked && post.slotsTotal !== original.slotsTotal) changes.slotsTotal = post.slotsTotal;
  if (post.description !== original.description) changes.description = post.description;
  if (post.goal !== original.goal) changes.goal = post.goal;
  if (post.closesAt !== original.closesAt) changes.closesAt = post.closesAt;
  const { commitment } = post;
  if (commitment.mode !== original.commitment.mode || commitment.minHoursPerWeek !== original.commitment.minHoursPerWeek ||
    commitment.maxHoursPerWeek !== original.commitment.maxHoursPerWeek) changes.commitment = commitment;
  if (JSON.stringify(post.requiredSkills) !== JSON.stringify(original.requiredSkills)) changes.requiredSkills = post.requiredSkills;
  return changes;
}
