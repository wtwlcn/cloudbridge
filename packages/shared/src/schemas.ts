import { z } from 'zod';
import {
  ADMIN_ROLES,
  ARTICLE_CATEGORIES,
  ARTICLE_STATUSES,
  DISTRICT_BY_CODE,
  MIN_SUBMIT_ELAPSED_MS,
  QUESTION_STATUSES,
  REGION_CODES,
  TOPIC_CODES,
  TRUST_LEVELS,
  USER_STATUSES,
} from './constants.js';

const username = z
  .string()
  .trim()
  .min(3)
  .max(20)
  .regex(/^[A-Za-z0-9_]+$/, 'USERNAME_FORMAT');

const nickname = z.string().trim().min(2).max(24);

const password = z
  .string()
  .min(8, 'PASSWORD_TOO_SHORT')
  .max(72)
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), { message: 'PASSWORD_TOO_WEAK' });

const email = z.string().trim().toLowerCase().email().max(120);

const regionEnum = z.enum(REGION_CODES);
const topicEnum = z.enum(TOPIC_CODES);

/** 分区必须真实存在，且与所选地区一致（由各 schema 的 superRefine 负责）。 */

const optionalHoneypot = z.literal('').optional().default('');

/* ------------------------------ 学生认证 ------------------------------ */

export const registerSchema = z
  .object({
    username,
    password,
    confirmPassword: z.string(),
    nickname,
    region: regionEnum.optional(),
    districtCode: z.string().trim().max(12).optional(),
    email: email.optional().or(z.literal('')).transform((v) => (v === '' ? undefined : v)),
    inviteCode: z.string().trim().max(32).optional().or(z.literal('')).transform((v) => (v === '' ? undefined : v)),
    agreeTerms: z.literal(true),
    website: optionalHoneypot,
    turnstileToken: z.string().max(2048).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.password !== val.confirmPassword) {
      ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'PASSWORD_MISMATCH' });
    }
    if (val.region && val.districtCode) {
      const d = DISTRICT_BY_CODE[val.districtCode];
      if (!d || d.region !== val.region) {
        ctx.addIssue({
          code: 'custom',
          path: ['districtCode'],
          message: 'DISTRICT_REGION_MISMATCH',
        });
      }
    }
    if (!val.region && val.districtCode) {
      ctx.addIssue({ code: 'custom', path: ['districtCode'], message: 'DISTRICT_REGION_MISMATCH' });
    }
  });

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(3).max(120),
    password: z.string().min(1).max(72),
    remember: z.boolean().optional().default(false),
    turnstileToken: z.string().max(2048).optional(),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    mode: z.enum(['recovery', 'email']),
    username: z.string().trim().min(3).max(20).optional(),
    recoveryCode: z.string().trim().min(8).max(64).optional(),
    email: email.optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.mode === 'recovery') {
      if (!val.username) ctx.addIssue({ code: 'custom', path: ['username'], message: 'REQUIRED' });
      if (!val.recoveryCode) {
        ctx.addIssue({ code: 'custom', path: ['recoveryCode'], message: 'REQUIRED' });
      }
    } else if (!val.email) {
      ctx.addIssue({ code: 'custom', path: ['email'], message: 'REQUIRED' });
    }
  });

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16).max(128),
    newPassword: password,
    confirmPassword: z.string(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.newPassword !== val.confirmPassword) {
      ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'PASSWORD_MISMATCH' });
    }
  });

export const changePasswordSchema = z
  .object({
    oldPassword: z.string().min(1).max(72),
    newPassword: password,
    confirmPassword: z.string(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.newPassword !== val.confirmPassword) {
      ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'PASSWORD_MISMATCH' });
    }
  });

export const profilePatchSchema = z
  .object({
    nickname: nickname.optional(),
    region: regionEnum.nullable().optional(),
    districtCode: z.string().trim().max(12).nullable().optional(),
    email: email.nullable().optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.districtCode) {
      const d = DISTRICT_BY_CODE[val.districtCode];
      if (!d) {
        ctx.addIssue({ code: 'custom', path: ['districtCode'], message: 'DISTRICT_UNKNOWN' });
      } else if (val.region && d.region !== val.region) {
        ctx.addIssue({
          code: 'custom',
          path: ['districtCode'],
          message: 'DISTRICT_REGION_MISMATCH',
        });
      }
    }
  });

export const deleteAccountSchema = z.object({ password: z.string().min(1).max(72) }).strict();

export const verifyEmailSchema = z.object({ token: z.string().trim().min(16).max(128) }).strict();

/* -------------------------------- 提问 -------------------------------- */

export const createQuestionSchema = z
  .object({
    region: regionEnum,
    districtCode: z.string().trim().max(12),
    nickname: z.string().trim().max(24).optional().or(z.literal('')).transform((v) => (v === '' ? undefined : v)),
    title: z.string().trim().min(5).max(80),
    content: z.string().trim().min(10).max(1500),
    topic: topicEnum,
    sourceLocale: z.enum(['ZH_CN', 'ZH_TW']).default('ZH_CN'),
    website: optionalHoneypot,
    elapsedMs: z.number().int().min(MIN_SUBMIT_ELAPSED_MS, 'SUBMIT_TOO_FAST').max(24 * 3600 * 1000),
    turnstileToken: z.string().max(2048).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    const d = DISTRICT_BY_CODE[val.districtCode];
    if (!d) {
      ctx.addIssue({ code: 'custom', path: ['districtCode'], message: 'DISTRICT_UNKNOWN' });
    } else if (d.region !== val.region) {
      ctx.addIssue({ code: 'custom', path: ['districtCode'], message: 'DISTRICT_REGION_MISMATCH' });
    }
  });

export const publicQuestionQuerySchema = z
  .object({
    region: regionEnum.optional(),
    district: z.string().trim().max(12).optional(),
    topic: topicEnum.optional(),
    status: z.enum(['ALL', 'PUBLISHED', 'ANSWERED']).optional().default('ALL'),
    q: z.string().trim().max(60).optional(),
    sort: z.enum(['latest', 'hot']).optional().default('latest'),
    page: z.coerce.number().int().min(1).max(1000).optional().default(1),
    pageSize: z.coerce.number().int().min(1).max(50).optional().default(10),
  })
  .strict();

export const myQuestionQuerySchema = z
  .object({
    status: z.enum(['ALL', ...QUESTION_STATUSES]).optional().default('ALL'),
    page: z.coerce.number().int().min(1).max(1000).optional().default(1),
    pageSize: z.coerce.number().int().min(1).max(50).optional().default(10),
  })
  .strict();

export const trendQuerySchema = z
  .object({ days: z.coerce.number().int().min(1).max(90).optional().default(30) })
  .strict();

/* -------------------------------- 后台 -------------------------------- */

export const adminLoginSchema = z
  .object({
    username: z.string().trim().min(3).max(50),
    password: z.string().min(1).max(72),
  })
  .strict();

export const adminQuestionQuerySchema = z
  .object({
    status: z.enum(['ALL', ...QUESTION_STATUSES]).optional().default('ALL'),
    region: regionEnum.optional(),
    district: z.string().trim().max(12).optional(),
    topic: topicEnum.optional(),
    q: z.string().trim().max(60).optional(),
    page: z.coerce.number().int().min(1).max(1000).optional().default(1),
    pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
  })
  .strict();

export const adminQuestionPatchSchema = z
  .object({
    districtCode: z.string().trim().max(12).optional(),
    topic: topicEnum.optional(),
    title: z.string().trim().min(5).max(80).optional(),
    content: z.string().trim().min(10).max(1500).optional(),
    nickname: z.string().trim().max(24).nullable().optional(),
    titleHk: z.string().trim().min(5).max(80).nullable().optional(),
    contentHk: z.string().trim().min(10).max(1500).nullable().optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.districtCode && !DISTRICT_BY_CODE[val.districtCode]) {
      ctx.addIssue({ code: 'custom', path: ['districtCode'], message: 'DISTRICT_UNKNOWN' });
    }
  });

export const rejectQuestionSchema = z
  .object({
    preset: z.enum(['IRRELEVANT', 'PRIVACY', 'ABUSIVE', 'DUPLICATE', 'UNCLEAR', 'OTHER']),
    note: z.string().trim().max(200).optional().or(z.literal('')).transform((v) => (v === '' ? undefined : v)),
  })
  .strict();

export const closeQuestionSchema = z
  .object({ reason: z.string().trim().min(1).max(200) })
  .strict();

export const answerUpsertSchema = z
  .object({
    content: z.string().trim().min(1).max(3000),
    contentHk: z.string().trim().max(3000).nullable().optional(),
  })
  .strict();

export const adminUserQuerySchema = z
  .object({
    status: z.enum(['ALL', ...USER_STATUSES]).optional().default('ALL'),
    trustLevel: z.enum(['ALL', ...TRUST_LEVELS]).optional().default('ALL'),
    region: regionEnum.optional(),
    q: z.string().trim().max(60).optional(),
    page: z.coerce.number().int().min(1).max(1000).optional().default(1),
    pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
  })
  .strict();

export const adminUserPatchSchema = z
  .object({
    status: z.enum(['ACTIVE', 'MUTED', 'BANNED']).optional(),
    trustLevel: z.enum(TRUST_LEVELS).optional(),
    reason: z.string().trim().min(2).max(200),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (!val.status && !val.trustLevel) {
      ctx.addIssue({ code: 'custom', path: ['status'], message: 'NOTHING_TO_CHANGE' });
    }
  });

export const adminResetPasswordSchema = z
  .object({ reason: z.string().trim().min(2).max(200) })
  .strict();

export const createAdminSchema = z
  .object({
    username: z.string().trim().min(3).max(50).regex(/^[A-Za-z0-9_.-]+$/),
    password,
    displayName: z.string().trim().min(2).max(50),
    role: z.enum(ADMIN_ROLES).default('EDITOR'),
  })
  .strict();

export const settingsUpdateSchema = z
  .object({
    askEnabled: z.boolean().optional(),
    maintenanceMode: z.boolean().optional(),
    maintenanceMessage: z.string().trim().max(200).optional(),
    contactEmail: z.string().trim().max(120).optional(),
    answerSlaHours: z.number().int().min(1).max(168).optional(),
    heroTitleZhCn: z.string().trim().min(4).max(60).optional(),
    heroTitleZhTw: z.string().trim().min(4).max(60).optional(),
  })
  .strict();

export const auditLogQuerySchema = z
  .object({
    action: z.string().trim().max(50).optional(),
    page: z.coerce.number().int().min(1).max(1000).optional().default(1),
    pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
  })
  .strict();

export const sensitiveWordSchema = z
  .object({
    word: z.string().trim().min(1).max(50),
    category: z.string().trim().min(1).max(30).default('general'),
    enabled: z.boolean().default(true),
  })
  .strict();

export const clientErrorSchema = z
  .object({
    message: z.string().trim().min(1).max(300),
    route: z.string().trim().max(200).optional(),
    ua: z.string().trim().max(200).optional(),
  })
  .strict();

/* ------------------------------ 类型导出 ------------------------------ */

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ProfilePatchInput = z.infer<typeof profilePatchSchema>;
export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
export type PublicQuestionQuery = z.infer<typeof publicQuestionQuerySchema>;
export type MyQuestionQuery = z.infer<typeof myQuestionQuerySchema>;
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type AdminQuestionQuery = z.infer<typeof adminQuestionQuerySchema>;
export type AdminQuestionPatchInput = z.infer<typeof adminQuestionPatchSchema>;
export type RejectQuestionInput = z.infer<typeof rejectQuestionSchema>;
export type AnswerUpsertInput = z.infer<typeof answerUpsertSchema>;
export type AdminUserQuery = z.infer<typeof adminUserQuerySchema>;
export type AdminUserPatchInput = z.infer<typeof adminUserPatchSchema>;
export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;

/* ------------------------------ 知识中心 ------------------------------ */

const articleCategoryEnum = z.enum(ARTICLE_CATEGORIES);
const articleStatusEnum = z.enum(ARTICLE_STATUSES);
const articleSlug = z
  .string()
  .trim()
  .min(3)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'SLUG_FORMAT');
const isoDate = z.string().datetime({ offset: true });

export const knowledgeQuerySchema = z
  .object({
    category: articleCategoryEnum.optional(),
    page: z.coerce.number().int().min(1).max(1000).optional().default(1),
    pageSize: z.coerce.number().int().min(1).max(50).optional().default(12),
  })
  .strict();

export const articleUpsertSchema = z
  .object({
    slug: articleSlug,
    category: articleCategoryEnum,
    titleZhCn: z.string().trim().min(2).max(100),
    titleZhTw: z.string().trim().min(2).max(100),
    excerptZhCn: z.string().trim().max(200).optional().default(''),
    excerptZhTw: z.string().trim().max(200).optional().default(''),
    contentZhCn: z.string().trim().min(50).max(30000),
    contentZhTw: z.string().trim().min(50).max(30000),
    coverUrl: z.string().trim().max(255).optional().default(''),
    status: articleStatusEnum.optional().default('DRAFT'),
    sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
  })
  .strict();

export const articlePatchSchema = articleUpsertSchema.partial().strict();

export const adminKnowledgeQuerySchema = z
  .object({
    status: z.enum(['ALL', ...ARTICLE_STATUSES]).optional().default('ALL'),
    category: articleCategoryEnum.optional(),
    q: z.string().trim().max(60).optional(),
    page: z.coerce.number().int().min(1).max(1000).optional().default(1),
    pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
  })
  .strict();

export const announcementUpsertSchema = z
  .object({
    titleZhCn: z.string().trim().min(2).max(80),
    titleZhTw: z.string().trim().min(2).max(80),
    bodyZhCn: z.string().trim().max(300).optional().default(''),
    bodyZhTw: z.string().trim().max(300).optional().default(''),
    link: z.string().trim().max(255).optional().default(''),
    isActive: z.boolean().optional().default(false),
    startsAt: isoDate.nullable().optional(),
    endsAt: isoDate.nullable().optional(),
  })
  .strict();

export const announcementPatchSchema = announcementUpsertSchema.partial().strict();

export const inviteCodeCreateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(3)
      .max(32)
      .regex(/^[A-Z0-9-]+$/, 'INVITE_CODE_FORMAT')
      .optional(),
    label: z.string().trim().min(2).max(80),
    region: regionEnum.optional(),
    districtCode: z.string().trim().max(12).optional(),
    maxUses: z.coerce.number().int().min(1).max(10000).optional().default(50),
    expiresAt: isoDate.nullable().optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.districtCode) {
      const meta = DISTRICT_BY_CODE[v.districtCode];
      if (!meta) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'DISTRICT_NOT_FOUND', path: ['districtCode'] });
      } else if (v.region && meta.region !== v.region) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'DISTRICT_REGION_MISMATCH', path: ['districtCode'] });
      }
    }
  });

export const inviteCodePatchSchema = z
  .object({
    label: z.string().trim().min(2).max(80).optional(),
    maxUses: z.coerce.number().int().min(1).max(10000).optional(),
    expiresAt: isoDate.nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export type KnowledgeQuery = z.infer<typeof knowledgeQuerySchema>;
export type ArticleUpsertInput = z.infer<typeof articleUpsertSchema>;
export type ArticlePatchInput = z.infer<typeof articlePatchSchema>;
export type AdminKnowledgeQuery = z.infer<typeof adminKnowledgeQuerySchema>;
export type AnnouncementUpsertInput = z.infer<typeof announcementUpsertSchema>;
export type AnnouncementPatchInput = z.infer<typeof announcementPatchSchema>;
export type InviteCodeCreateInput = z.infer<typeof inviteCodeCreateSchema>;
export type InviteCodePatchInput = z.infer<typeof inviteCodePatchSchema>;
