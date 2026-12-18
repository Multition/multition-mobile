import type { EditPostInput, ManagedPost, PublishPostInput } from '@/features/applications/api';
import type { components } from '@/types/generated/mvp-v1';

type Schemas = components['schemas'];
export type PostInput = PublishPostInput['post'];
export type Proposal = Schemas['CompetitionProposalInput'];

export type PostFields = {
  role: string; slots: string; description: string; skills: string; goal: string;
  mode: PostInput['commitment']['mode']; minHours: string; maxHours: string; deadline: string;
};

export const blankPost: PostFields = {
  role: '', slots: '1', description: '', skills: '', goal: '', mode: 'ONLINE',
  minHours: '', maxHours: '', deadline: '',
};

export function integer(value: string) {
  if (!/^\d+$/.test(value.trim())) return NaN;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : NaN;
}

export function parseVietnamDeadline(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return;
  const [, day, month, year] = match;
  // Multition's recruitment date ends at 23:59:59 in Vietnam.
  const iso = `${year}-${month}-${day}`;
  const date = new Date(`${iso}T16:59:59.999Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return;
  return date.toISOString();
}

export function deadlineLabel(value: string) {
  const vietnam = new Date(Date.parse(value) + 7 * 60 * 60 * 1000);
  const [year, month, day] = vietnam.toISOString().slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

export function existingFields(post: ManagedPost): PostFields {
  return {
    role: post.role, slots: String(post.slotsTotal), description: post.description,
    skills: post.requiredSkills.join(', '), goal: post.goal ?? '', mode: post.commitment.mode,
    minHours: String(post.commitment.minHoursPerWeek), maxHours: String(post.commitment.maxHoursPerWeek),
    deadline: deadlineLabel(post.closesAt),
  };
}

function validText(value: string, max: number) {
  return value.length > 0 && Array.from(value).length <= max;
}

export function parsePost(fields: PostFields, available: number, original?: ManagedPost, locked = false):
  { post: PostInput } | { error: string } {
  const role = locked && original ? original.role : fields.role.trim();
  const slotsTotal = locked && original ? original.slotsTotal : integer(fields.slots);
  const description = fields.description.trim();
  const requiredSkills = fields.skills === original?.requiredSkills.join(', ') ? original.requiredSkills
    : [...new Set(fields.skills.split(',').map((skill) => skill.trim()).filter(Boolean))];
  const goal = fields.goal.trim() || null;
  const minHoursPerWeek = integer(fields.minHours);
  const maxHoursPerWeek = integer(fields.maxHours);
  const closesAt = original && fields.deadline.trim() === deadlineLabel(original.closesAt)
    ? original.closesAt : parseVietnamDeadline(fields.deadline);

  if (!validText(role, 80)) return { error: 'Nhập vai trò tuyển (tối đa 80 ký tự).' };
  if (!(slotsTotal >= 1)) return { error: 'Nhập số suất là số nguyên dương.' };
  if (slotsTotal !== original?.slotsTotal && slotsTotal > available) {
    return { error: `Đội có thể dành tối đa ${Math.max(0, available)} suất cho bài này.` };
  }
  if (!validText(description, 3000)) return { error: 'Nhập mô tả công việc (tối đa 3.000 ký tự).' };
  if (requiredSkills.length > 12 || requiredSkills.some((skill) => !validText(skill, 48))) {
    return { error: 'Nhập tối đa 12 kỹ năng, mỗi kỹ năng tối đa 48 ký tự.' };
  }
  if (goal && !validText(goal, 300)) return { error: 'Mục tiêu tối đa 300 ký tự.' };
  if (!(minHoursPerWeek >= 0 && maxHoursPerWeek >= minHoursPerWeek && maxHoursPerWeek <= 168)) {
    return { error: 'Nhập khoảng giờ mỗi tuần từ 0 đến 168, số giờ tối đa phải từ mức tối thiểu trở lên.' };
  }
  if (!closesAt || (closesAt !== original?.closesAt && Date.parse(closesAt) <= Date.now())) {
    return { error: 'Nhập hạn tuyển trong tương lai theo định dạng DD/MM/YYYY.' };
  }

  return { post: { role, slotsTotal, description, requiredSkills, goal, closesAt,
    commitment: { mode: fields.mode, minHoursPerWeek, maxHoursPerWeek } } };
}

export function parseProposal(proposal: Proposal): Proposal | undefined {
  const title = proposal.title.trim();
  const organizerName = proposal.organizerName.trim();
  const officialUrl = proposal.officialUrl.trim();
  if (!validText(title, 160) || !validText(organizerName, 160) || !validText(officialUrl, 2048) ||
    !officialUrl.startsWith('https://')) return;
  try {
    const url = new URL(officialUrl);
    if (!url.hostname || url.username || url.password || !validText(url.href, 2048)) return;
    return { ...proposal, title, organizerName, officialUrl: url.href };
  } catch {
    return;
  }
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
