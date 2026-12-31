import type {
  AdminRole,
  ArticleCategory,
  ArticleStatus,
  Locale,
  QuestionStatus,
  RegionCode,
  TopicCode,
  TrustLevel,
  UserStatus,
} from './constants.js';

/* ------------------------------ 响应外壳 ------------------------------ */

export interface ApiSuccess<T, M = PageMeta> {
  ok: true;
  data: T;
  meta?: M;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiError {
  ok: false;
  error: ApiErrorBody;
}

export type ApiResponse<T, M = PageMeta> = ApiSuccess<T, M> | ApiError;

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
}

/* ------------------------------ 公开数据 ------------------------------ */

export interface DistrictDto {
  code: string;
  region: RegionCode;
  nameZhCn: string;
  nameZhTw: string;
  nameEn: string;
  onMap: boolean;
}

export interface TopicDto {
  code: TopicCode;
  nameZhCn: string;
  nameZhTw: string;
}

export interface SiteSettingsDto {
  askEnabled: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  contactEmail: string;
  answerSlaHours: number;
  heroTitleZhCn: string;
  heroTitleZhTw: string;
}

export interface StatsOverviewDto {
  /** 当前公开问题数（PUBLISHED + ANSWERED，未软删除）。 */
  total: number;
  answered: number;
  today: number;
  byRegion: Record<RegionCode, number>;
  /** 分区代码 -> 公开问题数；含「其他/不确定」。 */
  districts: Record<string, number>;
  /** 至少有 1 条公开问题的地图展示分区数。 */
  coveredDistricts: number;
  /** 地图展示分区总数（香港 18 + 澳门 8）。 */
  mapDistrictTotal: number;
  updatedAt: string;
}

export interface TrendPointDto {
  date: string;
  questions: number;
  answers: number;
}

export interface BootstrapDto {
  settings: SiteSettingsDto;
  districts: DistrictDto[];
  topics: TopicDto[];
  stats: StatsOverviewDto;
  locale: Locale;
}

export interface QuestionListItemDto {
  id: string;
  region: RegionCode;
  districtCode: string;
  topic: TopicCode;
  title: string;
  excerpt: string;
  /** 注销账号的历史问题昵称为空，前端按语言显示「已注销用户」。 */
  nickname: string | null;
  status: QuestionStatus;
  answerCount: number;
  viewCount: number;
  createdAt: string;
  publishedAt: string | null;
  /** 繁体内容是否由系统自动转换生成。 */
  isConverted: boolean;
}

export interface AdminAnswerDto extends AnswerDto {
  authorId: string;
  deletedAt: string | null;
  contentHk: string | null;
}

export interface AnswerDto {
  id: string;
  authorName: string;
  authorTitle: string;
  /** Markdown 原文，仅后台编辑用。 */
  content: string;
  /** 服务端渲染并按白名单清洗后的 HTML，公开页直接展示。 */
  contentHtml: string;
  isOfficial: boolean;
  createdAt: string;
  isConverted: boolean;
}

export interface QuestionDetailDto extends QuestionListItemDto {
  content: string;
  rejectReason: string | null;
  /** 原文（当接口按繁体返回转换稿时，前端可切换查看）。 */
  originalTitle: string;
  originalContent: string;
  originalLocale: 'ZH_CN' | 'ZH_TW';
  answers: AnswerDto[];
  related: QuestionListItemDto[];
}

export interface MyQuestionDto {
  id: string;
  region: RegionCode;
  districtCode: string;
  topic: TopicCode;
  title: string;
  status: QuestionStatus;
  rejectReason: string | null;
  answerCount: number;
  createdAt: string;
  publishedAt: string | null;
}

/* ------------------------------ 学生账号 ------------------------------ */

export interface StudentProfileDto {
  id: string;
  username: string;
  nickname: string;
  region: RegionCode | null;
  districtCode: string | null;
  email: string | null;
  emailVerified: boolean;
  trustLevel: TrustLevel;
  status: UserStatus;
  quotaPerDay: number;
  quotaUsedToday: number;
  createdAt: string;
}

export interface RegisterResultDto {
  profile: StudentProfileDto;
  /** 一次性恢复码明文，仅在注册响应里出现一次。 */
  recoveryCode: string;
}

export interface ForgotPasswordResultDto {
  /** 恢复码核验通过时直接返回一次性重置令牌；邮箱方式不回传令牌。 */
  resetToken?: string;
  emailSent: boolean;
}

/* -------------------------------- 后台 -------------------------------- */

export interface AdminProfileDto {
  id: string;
  username: string;
  displayName: string;
  role: AdminRole;
}

export interface AdminQuestionListItemDto extends QuestionListItemDto {
  username: string | null;
  trustLevel: TrustLevel | null;
  isSeed: boolean;
  updatedAt: string;
}

export interface AdminQuestionDetailDto extends AdminQuestionListItemDto {
  content: string;
  originalTitle: string;
  originalContent: string;
  titleHk: string | null;
  contentHk: string | null;
  sourceLocale: 'ZH_CN' | 'ZH_TW';
  ipHash: string | null;
  rejectReason: string | null;
  userId: string | null;
  userStatus: UserStatus | null;
  answers: AdminAnswerDto[];
  sensitiveHits: SensitiveHitDto[];
  piiHints: string[];
  audit: AuditLogDto[];
}

export interface SensitiveHitDto {
  word: string;
  category: string;
}

export interface AuditLogDto {
  id: string;
  actorType: 'ADMIN' | 'USER' | 'SYSTEM';
  actorName: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  detail: unknown;
  createdAt: string;
}

export interface AdminUserListItemDto {
  id: string;
  username: string;
  nickname: string;
  region: RegionCode | null;
  districtCode: string | null;
  trustLevel: TrustLevel;
  status: UserStatus;
  questionCount: number;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AdminUserDetailDto extends AdminUserListItemDto {
  email: string | null;
  emailVerifiedAt: string | null;
  inviteCode: string | null;
  questions: MyQuestionDto[];
  audit: AuditLogDto[];
}

export interface AdminStatsDto {
  pending: number;
  publishedWaiting: number;
  answered: number;
  totalQuestions: number;
  studentCount: number;
  trend: TrendPointDto[];
  byRegion: Record<RegionCode, number>;
  byTopic: Record<TopicCode, number>;
  recent: AuditLogDto[];
}

export interface AdminResetPasswordResultDto {
  /** 一次性重置码明文，仅此一次返回，由管理员线下转交。 */
  resetCode: string;
}

export interface SensitiveWordDto {
  id: string;
  word: string;
  category: string;
  enabled: boolean;
  createdAt: string;
}

/* ------------------------------ 知识中心 ------------------------------ */

export interface ArticleListItemDto {
  slug: string;
  category: ArticleCategory;
  /** 已按请求语言选择简/繁。 */
  title: string;
  excerpt: string;
  readingMinutes: number;
  coverUrl: string;
  publishedAt: string | null;
}

export interface ArticleDetailDto extends ArticleListItemDto {
  /** 服务端渲染并白名单清洗后的 HTML，前端直接 v-html。 */
  contentHtml: string;
  relatedQuestions: QuestionListItemDto[];
}

export interface AdminArticleDto {
  id: string;
  slug: string;
  category: ArticleCategory;
  titleZhCn: string;
  titleZhTw: string;
  excerptZhCn: string;
  excerptZhTw: string;
  contentZhCn: string;
  contentZhTw: string;
  coverUrl: string;
  status: ArticleStatus;
  sortOrder: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementDto {
  id: string;
  title: string;
  body: string;
  link: string;
}

export interface AdminAnnouncementDto {
  id: string;
  titleZhCn: string;
  titleZhTw: string;
  bodyZhCn: string;
  bodyZhTw: string;
  link: string;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InviteCodeDto {
  id: string;
  code: string;
  label: string;
  region: RegionCode | null;
  districtCode: string | null;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
}
