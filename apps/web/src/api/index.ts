import type {
  AdminAnnouncementDto,
  AdminArticleDto,
  AdminProfileDto,
  AdminQuestionDetailDto,
  AdminQuestionListItemDto,
  AdminStatsDto,
  AdminUserDetailDto,
  AdminUserListItemDto,
  AnnouncementDto,
  AnswerDto,
  ArticleDetailDto,
  ArticleListItemDto,
  AuditLogDto,
  BootstrapDto,
  ForgotPasswordResultDto,
  InviteCodeDto,
  Locale,
  MyQuestionDto,
  QuestionDetailDto,
  QuestionListItemDto,
  RegisterResultDto,
  RegisterInput,
  SensitiveWordDto,
  SiteSettingsDto,
  StatsOverviewDto,
  StudentProfileDto,
  TrendPointDto,
} from '@yunqiao/shared';
import { del, get, patch, post, put, type ApiResult, type Query } from './http';

/* ------------------------------ 公开 ------------------------------ */

export const fetchBootstrap = (locale: Locale) =>
  get<BootstrapDto>('/bootstrap', { locale }).then((r) => r.data);

export const fetchStats = () => get<StatsOverviewDto>('/stats/overview').then((r) => r.data);

export const fetchTrend = (days: number) =>
  get<TrendPointDto[]>('/stats/trend', { query: { days } }).then((r) => r.data);

export const fetchQuestions = (query: Query, locale: Locale) =>
  get<{ items: QuestionListItemDto[] }>('/questions', { query, locale });

export const fetchQuestion = (id: string, locale: Locale) =>
  get<QuestionDetailDto>(`/questions/${encodeURIComponent(id)}`, { locale }).then((r) => r.data);

/* ------------------------------ 学生 ------------------------------ */

export const fetchMyQuestions = (query: Query, locale: Locale) =>
  get<{ items: MyQuestionDto[] }>('/questions/mine', { query, locale });

export const createQuestion = (body: unknown, locale: Locale) =>
  post<{ id: string; status: string }>('/questions', body, { locale }).then((r) => r.data);

export const registerStudent = (body: RegisterInput, locale: Locale) =>
  post<RegisterResultDto & { csrfToken: string }>('/auth/register', body, { locale }).then((r) => r.data);

export const loginStudent = (body: { identifier: string; password: string; remember: boolean }) =>
  post<{ profile: StudentProfileDto; csrfToken: string }>('/auth/login', body).then((r) => r.data);

export const logoutStudent = () => post<{ loggedOut: boolean }>('/auth/logout').then((r) => r.data);

export const fetchMe = () => get<StudentProfileDto>('/auth/me').then((r) => r.data);

export const patchMe = (body: unknown) => patch<StudentProfileDto>('/auth/me', body).then((r) => r.data);

export const changePassword = (body: unknown) =>
  post<{ changed: boolean }>('/auth/change-password', body).then((r) => r.data);

export const forgotPassword = (body: unknown) =>
  post<ForgotPasswordResultDto & { smtpConfigured: boolean }>('/auth/forgot-password', body).then((r) => r.data);

export const resetPassword = (body: unknown) =>
  post<{ reset: boolean }>('/auth/reset-password', body).then((r) => r.data);

export const verifyEmail = (token: string) =>
  post<{ verified: boolean }>('/auth/verify-email', { token }).then((r) => r.data);

export const resendVerification = () =>
  post<{ sent: boolean; smtpConfigured: boolean }>('/auth/resend-verification').then((r) => r.data);

export const deleteAccount = (password: string) =>
  del<{ deleted: boolean }>('/auth/me', { password }).then((r) => r.data);

export const ensureStudentCsrf = () => get<{ token: string }>('/auth/csrf').then((r) => r.data.token);

/* ------------------------------ 后台 ------------------------------ */

const adminOpts = { scope: 'admin' as const };

export const ensureAdminCsrf = () =>
  get<{ token: string }>('/admin/auth/csrf', adminOpts).then((r) => r.data.token);

export const adminLogin = (body: { username: string; password: string }) =>
  post<{ profile: AdminProfileDto; csrfToken: string }>('/admin/auth/login', body, adminOpts).then(
    (r) => r.data,
  );

export const adminLogout = () => post<{ loggedOut: boolean }>('/admin/auth/logout', {}, adminOpts).then((r) => r.data);

export const adminMe = () => get<AdminProfileDto>('/admin/auth/me', adminOpts).then((r) => r.data);

export const adminStats = () => get<AdminStatsDto>('/admin/stats', adminOpts).then((r) => r.data);

export const adminQuestions = (query: Query) =>
  get<{ items: AdminQuestionListItemDto[] }>('/admin/questions', { ...adminOpts, query });

export const adminQuestion = (id: string) =>
  get<AdminQuestionDetailDto>(`/admin/questions/${encodeURIComponent(id)}`, adminOpts).then((r) => r.data);

export const adminApproveQuestion = (id: string) =>
  post<{ approved: boolean }>(`/admin/questions/${encodeURIComponent(id)}/approve`, {}, adminOpts).then((r) => r.data);

export const adminRejectQuestion = (id: string, body: { preset: string; note?: string }) =>
  post<{ rejected: boolean }>(`/admin/questions/${encodeURIComponent(id)}/reject`, body, adminOpts).then((r) => r.data);

export const adminPatchQuestion = (id: string, body: unknown) =>
  patch<{ updated: boolean }>(`/admin/questions/${encodeURIComponent(id)}`, body, adminOpts).then((r) => r.data);

export const adminCloseQuestion = (id: string, reason: string) =>
  post<{ closed: boolean }>(`/admin/questions/${encodeURIComponent(id)}/close`, { reason }, adminOpts).then((r) => r.data);

export const adminReopenQuestion = (id: string) =>
  post<{ reopened: boolean }>(`/admin/questions/${encodeURIComponent(id)}/reopen`, {}, adminOpts).then((r) => r.data);

export const adminDeleteQuestion = (id: string) =>
  del<{ deleted: boolean }>(`/admin/questions/${encodeURIComponent(id)}`, undefined, adminOpts).then((r) => r.data);

export const adminCreateAnswer = (questionId: string, body: { content: string; contentHk?: string | null }) =>
  post<{ id: string }>(`/admin/questions/${encodeURIComponent(questionId)}/answers`, body, adminOpts).then((r) => r.data);

export const adminPatchAnswer = (answerId: string, body: { content: string; contentHk?: string | null }) =>
  patch<{ updated: boolean }>(`/admin/answers/${encodeURIComponent(answerId)}`, body, adminOpts).then((r) => r.data);

export const adminDeleteAnswer = (answerId: string) =>
  del<{ deleted: boolean }>(`/admin/answers/${encodeURIComponent(answerId)}`, undefined, adminOpts).then((r) => r.data);

export const adminUsers = (query: Query) =>
  get<{ items: AdminUserListItemDto[] }>('/admin/users', { ...adminOpts, query });

export const adminUser = (id: string) =>
  get<AdminUserDetailDto>(`/admin/users/${encodeURIComponent(id)}`, adminOpts).then((r) => r.data);

export const adminPatchUser = (id: string, body: unknown) =>
  patch<{ updated: boolean }>(`/admin/users/${encodeURIComponent(id)}`, body, adminOpts).then((r) => r.data);

export const adminResetUserPassword = (id: string, reason: string) =>
  post<{ resetCode: string }>(`/admin/users/${encodeURIComponent(id)}/reset-password`, { reason }, adminOpts).then((r) => r.data);

export const adminDeleteUser = (id: string, reason: string) =>
  del<{ deleted: boolean }>(`/admin/users/${encodeURIComponent(id)}`, { reason }, adminOpts).then((r) => r.data);

export const adminSettings = () => get<SiteSettingsDto>('/admin/settings', adminOpts).then((r) => r.data);

export const adminUpdateSettings = (body: unknown) =>
  put<SiteSettingsDto>('/admin/settings', body, adminOpts).then((r) => r.data);

export const adminAuditLogs = (query: Query) =>
  get<{ items: AuditLogDto[] }>('/admin/audit-logs', { ...adminOpts, query });

export const adminSensitiveWords = () =>
  get<SensitiveWordDto[]>('/admin/sensitive-words', adminOpts).then((r) => r.data);

export const adminAddSensitiveWord = (body: { word: string; category: string; enabled: boolean }) =>
  post<SensitiveWordDto>('/admin/sensitive-words', body, adminOpts).then((r) => r.data);

export const adminDeleteSensitiveWord = (id: string) =>
  del<{ deleted: boolean }>(`/admin/sensitive-words/${encodeURIComponent(id)}`, undefined, adminOpts).then((r) => r.data);

export const adminList = () =>
  get<Array<{ id: string; username: string; displayName: string; role: string; isActive: boolean; lastLoginAt: string | null; createdAt: string }>>('/admin/admins', adminOpts).then((r) => r.data);

export const adminCreateAdmin = (body: { username: string; password: string; displayName: string; role: 'SUPERADMIN' | 'EDITOR' }) =>
  post('/admin/admins', body, adminOpts).then((r) => r.data);

/* ------------------------------ 知识中心与公告 ------------------------------ */

export const fetchArticles = (query: Query, locale: Locale) =>
  get<{ items: ArticleListItemDto[] }>('/knowledge', { query, locale });

export const fetchArticle = (slug: string, locale: Locale) =>
  get<ArticleDetailDto>(`/knowledge/${encodeURIComponent(slug)}`, { locale }).then((r) => r.data);

export const fetchAnnouncements = (locale: Locale) =>
  get<AnnouncementDto[] | { items: AnnouncementDto[] }>('/announcements', { locale }).then((r) =>
    Array.isArray(r.data) ? r.data : (r.data?.items ?? []),
  );

/* 后台：知识文章（SUPERADMIN 与 EDITOR） */
export const adminKnowledge = (query: Query) =>
  get<{ items: AdminArticleDto[] }>('/admin/knowledge', { ...adminOpts, query });

export const adminArticle = (id: string) =>
  get<AdminArticleDto>(`/admin/knowledge/${encodeURIComponent(id)}`, adminOpts).then((r) => r.data);

export const adminCreateArticle = (body: unknown) =>
  post<AdminArticleDto>('/admin/knowledge', body, adminOpts).then((r) => r.data);

export const adminPatchArticle = (id: string, body: unknown) =>
  patch<AdminArticleDto>(`/admin/knowledge/${encodeURIComponent(id)}`, body, adminOpts).then((r) => r.data);

export const adminDeleteArticle = (id: string) =>
  del<{ deleted: boolean }>(`/admin/knowledge/${encodeURIComponent(id)}`, undefined, adminOpts).then((r) => r.data);

/* 后台：公告 */
export const adminAnnouncements = () =>
  get<AdminAnnouncementDto[]>('/admin/announcements', adminOpts).then((r) => r.data);

export const adminCreateAnnouncement = (body: unknown) =>
  post<AdminAnnouncementDto>('/admin/announcements', body, adminOpts).then((r) => r.data);

export const adminPatchAnnouncement = (id: string, body: unknown) =>
  patch<AdminAnnouncementDto>(`/admin/announcements/${encodeURIComponent(id)}`, body, adminOpts).then((r) => r.data);

export const adminDeleteAnnouncement = (id: string) =>
  del<{ deleted: boolean }>(`/admin/announcements/${encodeURIComponent(id)}`, undefined, adminOpts).then((r) => r.data);

/* 后台：学校邀请码（仅 SUPERADMIN） */
export const adminInviteCodes = () =>
  get<InviteCodeDto[]>('/admin/invite-codes', adminOpts).then((r) => r.data);

export const adminCreateInviteCode = (body: unknown) =>
  post<InviteCodeDto>('/admin/invite-codes', body, adminOpts).then((r) => r.data);

export const adminPatchInviteCode = (id: string, body: unknown) =>
  patch<InviteCodeDto>(`/admin/invite-codes/${encodeURIComponent(id)}`, body, adminOpts).then((r) => r.data);

export const adminDeleteInviteCode = (id: string) =>
  del<{ deleted: boolean; deactivated?: boolean; referencedBy?: number }>(
    `/admin/invite-codes/${encodeURIComponent(id)}`,
    undefined,
    adminOpts,
  ).then((r) => r.data);

export type { AnswerDto, ApiResult };
