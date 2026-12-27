import { ApiError } from '@/lib/api';

import type { Competition, CompetitionReference, CompetitionSummary, DiscoveryApi, Page, RecruitmentPost } from './api';

const campus: Competition = {
  id: 'a3567507-5d77-4dcb-8aa9-d41ed8f72b90',
  title: 'Campus Design Challenge',
  organizerName: 'Campus Design Club',
  category: 'DESIGN',
  coverImageUrl: null,
  verificationStatus: 'VERIFIED',
  reviewReason: null,
  locationLabel: 'Toàn quốc',
  mode: 'ONLINE',
  registrationDeadlineAt: '2027-02-24T16:59:00Z',
  featured: true,
  description: 'Thử thách thiết kế sản phẩm dành cho học sinh và sinh viên. Các đội nghiên cứu một vấn đề trong đời sống sinh viên và trình bày nguyên mẫu trước ban giám khảo.',
  officialUrl: 'https://example.org/competitions/campus-design-challenge',
  minTeamSize: 2,
  maxTeamSize: 4,
};

const hackathon: Competition = {
  ...campus,
  id: '2d2dfce4-637f-4685-8d3d-b694f6217ebe',
  title: 'Campus Build Hackathon',
  organizerName: 'Campus Developer Club',
  category: 'TECHNOLOGY',
  locationLabel: 'Hà Nội',
  mode: 'IN_PERSON',
  registrationDeadlineAt: '2027-03-01T16:59:00Z',
  description: 'Trong hai ngày, các đội phát triển và trình diễn sản phẩm công nghệ phục vụ cộng đồng sinh viên.',
  officialUrl: 'https://example.org/competitions/campus-build-hackathon',
  maxTeamSize: 5,
};

const strategy: Competition = {
  ...campus,
  id: '08710cee-db7c-4efd-aad4-aab25d592dcb',
  title: 'Brand Strategy Cup',
  organizerName: 'Sinh viên Marketing',
  category: 'MARKETING',
  registrationDeadlineAt: '2027-03-12T16:59:00Z',
  description: 'Phân tích tình huống kinh doanh và xây dựng chiến lược thương hiệu cho một sản phẩm mới.',
  officialUrl: 'https://example.org/competitions/brand-strategy-cup',
};

export const mockCompetitions: readonly Competition[] = [
  campus,
  hackathon,
  strategy,
  {
    ...campus,
    id: 'a3cd4923-6326-49b9-a423-0daca7b2d000',
    title: 'Green Campus Challenge',
    organizerName: 'Green Campus Club',
    category: 'ENVIRONMENT',
    locationLabel: 'TP.HCM',
    mode: 'HYBRID',
    registrationDeadlineAt: null,
    description: 'Các đội đề xuất giải pháp giảm rác thải và tiết kiệm năng lượng trong trường học.',
    officialUrl: 'https://example.org/competitions/green-campus-challenge',
    maxTeamSize: null,
  },
  {
    ...campus,
    id: '596cf568-b23f-49b1-bde7-1d91e151e963',
    title: 'Student Investment Challenge',
    organizerName: 'Finance Lab',
    category: 'FINANCE',
    registrationDeadlineAt: '2027-04-09T16:59:00Z',
    description: 'Xây dựng và bảo vệ một danh mục đầu tư dựa trên dữ liệu thị trường giả lập.',
    officialUrl: 'https://example.org/competitions/student-investment-challenge',
    featured: false,
  },
];

const pending: CompetitionReference = {
  id: 'd08a5072-128a-4668-b940-bb6401d3e548',
  title: 'Đổi mới sáng tạo trẻ',
  category: 'BUSINESS',
  coverImageUrl: null,
  verificationStatus: 'PENDING_VERIFICATION',
  reviewReason: null,
};

export function reference({ id, title, category, coverImageUrl, verificationStatus, reviewReason }: CompetitionReference): CompetitionReference {
  return { id, title, category, coverImageUrl, verificationStatus, reviewReason };
}

function summary(item: Competition): CompetitionSummary {
  const { organizerName, locationLabel, mode, registrationDeadlineAt, featured } = item;
  return { ...reference(item), organizerName, locationLabel, mode, registrationDeadlineAt, featured };
}

const nova: RecruitmentPost = {
  id: '53cc7940-b7d0-4dc4-ae2d-d4bf1868c20b',
  team: { id: '06cd6331-8dc7-4c4c-ada7-5bac959a0515', name: 'Nova' },
  competition: reference(campus),
  role: 'UI/UX Designer',
  captain: { id: 'c1e9a61a-dada-41dd-a056-1e6f26f54fd2', displayName: 'Minh Anh', avatarUrl: null },
  confirmedMemberCount: 3,
  targetTeamSize: 4,
  description: 'Phụ trách nghiên cứu người dùng và dựng nguyên mẫu. Đội đã có lập trình viên và người phụ trách nội dung. Cả đội sẽ cùng thử nghiệm giải pháp với sinh viên.',
  requiredSkills: ['Figma', 'Nghiên cứu người dùng'],
  commitment: { minHoursPerWeek: 6, maxHoursPerWeek: 8, mode: 'ONLINE' },
  goal: 'Hoàn thiện nguyên mẫu và nộp bài đúng hạn.',
  slotsTotal: 1,
  slotsFilled: 0,
  slotsRemaining: 1,
  status: 'OPEN',
  moderationClosedReason: null,
  closesAt: '2027-02-15T16:59:00Z',
  createdAt: '2026-12-12T02:00:00Z',
  updatedAt: '2026-12-12T02:00:00Z',
};

export const mockRecruitmentPosts: readonly RecruitmentPost[] = [
  nova,
  {
    ...nova,
    id: 'e0874654-a322-4eab-8622-6f00f8aaf6c4',
    team: { id: '286ab5bf-c286-499b-ace8-059dbba29b66', name: 'Byte Builders' },
    competition: reference(hackathon),
    role: 'React Native Developer',
    confirmedMemberCount: 2,
    targetTeamSize: 4,
    slotsTotal: 2,
    slotsRemaining: 2,
    description: 'Xây dựng các màn hình chính và kết nối API cho sản phẩm trong hai ngày thi.',
    requiredSkills: ['TypeScript', 'React Native'],
    commitment: { minHoursPerWeek: 8, maxHoursPerWeek: 10, mode: 'IN_PERSON' },
    closesAt: '2027-02-22T16:59:00Z',
  },
  {
    ...nova,
    id: 'ecbddd3e-5903-4ca0-8de0-9c7ca0ab8c35',
    team: { id: '79c65fff-bee8-4292-9912-8510cb000e14', name: 'Spark' },
    competition: pending,
    role: 'Phân tích thị trường',
    description: 'Tìm hiểu nhu cầu sinh viên, tổng hợp dữ liệu và xây dựng đề xuất kinh doanh.',
    requiredSkills: ['Khảo sát', 'Google Sheets'],
  },
  {
    ...nova,
    id: '34ad7d19-4935-4383-8c92-fb4d52aa4975',
    team: { id: 'd880c97f-ebad-4c1c-b92c-c405551bb227', name: 'Studio 24' },
    captain: { id: '93c2b95a-5d77-478a-bd4c-ccb94eba8faa', displayName: 'Hà Linh', avatarUrl: null },
    role: 'Product Designer',
    description: 'Phối hợp với đội để thiết kế luồng sử dụng và thử nghiệm nguyên mẫu.',
    requiredSkills: ['Figma', 'Prototyping'],
    createdAt: '2026-12-10T02:00:00Z',
    updatedAt: '2026-12-10T02:00:00Z',
  },
];

function normalize(value: string) {
  return value.trim().toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
}

function matches(term: string, ...values: string[]) {
  return !term || values.some((value) => normalize(value).includes(term));
}

function competitionOrder({ registrationDeadlineAt }: Competition, asOf: number) {
  if (!registrationDeadlineAt) return { priority: 1, deadline: 0 };
  const deadline = Date.parse(registrationDeadlineAt);
  return { priority: deadline > asOf ? 0 : 2, deadline };
}

function validId(id: string) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    throw new ApiError(400, 'INVALID_REQUEST');
  }
  return id.toLowerCase();
}

function searchTerm(q: string, limit: number) {
  if ([...q.trim()].length > 100 || !Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new ApiError(422, 'VALIDATION_FAILED');
  }
  return normalize(q);
}

function page<T>(items: T[], scope: string, cursor: string | undefined, limit: number): Page<T> {
  const start = cursor === undefined ? 0 : Number(cursor.split(':', 1)[0]);
  if (cursor !== undefined &&
    (!Number.isSafeInteger(start) || start < 1 || cursor !== `${start}:${scope}`)) {
    throw new ApiError(400, 'INVALID_CURSOR');
  }
  const end = start + limit;
  return { items: items.slice(start, end), nextCursor: end < items.length ? `${end}:${scope}` : null };
}

function waitForMock(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, 400);
    function cancel() {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      reject(new Error('Request cancelled'));
    }
    if (signal.aborted) cancel();
    else signal.addEventListener('abort', cancel, { once: true });
  });
}

export function createMockDiscoveryApi(
  projectPost: (post: RecruitmentPost) => RecruitmentPost = (post) => post,
  posts = mockRecruitmentPosts,
  competitions: readonly Competition[] = mockCompetitions,
  getInterests: () => Competition['category'][] = () => [],
): DiscoveryApi {
  return {
    async listCompetitions({ q = '', category, featured = false, cursor, limit = 20 }, signal) {
      await waitForMock(signal);
      const term = searchTerm(q, limit);
      const interests = featured && !category && !term ? getInterests() : [];
      const scope = JSON.stringify(['competitions', q.trim(), category ?? null, featured, limit, interests]);
      const asOf = Date.now();
      const items = competitions
        .filter((item) => item.verificationStatus === 'VERIFIED' &&
          (!category || item.category === category) &&
          (!featured || item.featured) &&
          matches(term, item.title, item.organizerName))
        .sort((a, b) => {
          const first = competitionOrder(a, asOf);
          const second = competitionOrder(b, asOf);
          const preference = Number(interests.includes(b.category)) - Number(interests.includes(a.category));
          return first.priority - second.priority || preference || first.deadline - second.deadline || a.id.localeCompare(b.id);
        });
      const result = page(items, scope, cursor, limit);
      return { ...result, items: result.items.map(summary) };
    },
    async getCompetition(id, signal) {
      await waitForMock(signal);
      const competitionId = validId(id);
      const item = competitions.find((entry) => entry.id === competitionId && entry.verificationStatus === 'VERIFIED');
      if (!item) throw new ApiError(404, 'NOT_FOUND');
      return item;
    },
    async listPosts({ q = '', competitionId, cursor, limit = 20 }, signal) {
      await waitForMock(signal);
      const term = searchTerm(q, limit);
      const id = competitionId === undefined ? undefined : validId(competitionId);
      if (id && !competitions.some((item) => item.id === id && item.verificationStatus === 'VERIFIED')) {
        throw new ApiError(404, 'NOT_FOUND');
      }
      const scope = JSON.stringify(['recruitment-posts', q.trim(), id ?? null, limit]);
      const items = posts.map(projectPost)
        .filter((item) => (!id || item.competition.id === id) &&
          (item.competition.verificationStatus === 'VERIFIED' || item.competition.verificationStatus === 'PENDING_VERIFICATION') &&
          item.status === 'OPEN' && item.slotsRemaining > 0 && Date.parse(item.closesAt) > Date.now() &&
          matches(term, item.team.name, item.role, item.competition.title, ...item.requiredSkills))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
      return page(items, scope, cursor, limit);
    },
    async getPost(id, signal) {
      await waitForMock(signal);
      const postId = validId(id);
      const base = posts.find((entry) => entry.id === postId);
      if (!base) throw new ApiError(404, 'NOT_FOUND');
      const item = projectPost(base);
      const expired = item.status === 'OPEN' && Date.parse(item.closesAt) <= Date.now();
      const status = expired ? 'EXPIRED' : item.status;
      return {
        ...item,
        status,
        slotsRemaining: status === 'OPEN' ? item.slotsRemaining : 0,
        viewer: { applicationId: null, applyBlockedReason: status === 'OPEN' ? null : 'POST_NOT_OPEN' },
      };
    },
  };
}

export const mockDiscoveryApi = createMockDiscoveryApi();
