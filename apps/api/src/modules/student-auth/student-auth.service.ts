import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Prisma } from '@prisma/client';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  ProfilePatchInput,
  RegisterInput,
  RegisterResultDto,
  ResetPasswordInput,
  StudentProfileDto,
} from '@yunqiao/shared';
import { TRUST_LEVEL_QUOTA } from '@yunqiao/shared';
import { AuditService } from '../../common/audit.service';
import { ApiException } from '../../common/errors';
import {
  generateRecoveryCode,
  generateToken,
  hashPassword,
  normalizeRecoveryCode,
  sha256,
  verifyPassword,
} from '../../common/crypto';
import { hashIp } from '../../common/ip';
import { LoginLockout } from '../../common/login-lock';
import { JWT_USER_AUDIENCE } from '../../common/student-auth.guard';
import { TurnstileService } from '../../common/turnstile.service';
import { PrismaService } from '../../prisma/prisma.service';
import { QuestionsService } from '../questions/questions.service';

const RESET_TOKEN_TTL_MS = 60 * 60_000;
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60_000;

@Injectable()
export class StudentAuthService {
  private readonly lockout = new LoginLockout();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly turnstile: TurnstileService,
    private readonly questions: QuestionsService,
  ) {}

  /* ------------------------------ 注册 ------------------------------ */

  async register(
    input: RegisterInput,
    ip: string,
  ): Promise<{ result: RegisterResultDto; token: string }> {
    if (process.env.REGISTRATION_OPEN === 'false') {
      throw ApiException.forbidden('当前暂停注册');
    }
    if (!(await this.turnstile.verify(input.turnstileToken, ip))) {
      throw new ApiException('CAPTCHA_FAILED', '人机验证未通过，请重试');
    }

    const inviteRequired = process.env.INVITE_REQUIRED === 'true';
    if (inviteRequired && !input.inviteCode) {
      throw ApiException.validation('需要学校邀请码才能注册');
    }

    const existing = await this.prisma.studentUser.findFirst({
      where: {
        OR: [{ username: input.username }, ...(input.email ? [{ email: input.email }] : [])],
      },
      select: { username: true, email: true },
    });
    if (existing) {
      throw ApiException.validation(
        existing.username === input.username ? '用户名已被占用' : '该邮箱已被使用',
      );
    }

    let region = input.region ?? null;
    let districtCode = input.districtCode ?? null;
    let inviteCodeId: string | null = null;

    if (input.inviteCode) {
      const invite = await this.prisma.inviteCode.findUnique({ where: { code: input.inviteCode } });
      if (!invite || !invite.isActive) {
        throw ApiException.validation('邀请码无效或已停用');
      }
      if (invite.expiresAt && invite.expiresAt.getTime() < Date.now()) {
        throw ApiException.validation('邀请码已过期');
      }
      if (invite.usedCount >= invite.maxUses) {
        throw ApiException.validation('邀请码使用次数已达上限');
      }
      // 邀请码只预填地区/分区，不做身份核验，也不提升信任等级（规划 §0.3 / §6.2）。
      region = region ?? invite.region;
      districtCode = districtCode ?? invite.districtCode;
      inviteCodeId = invite.id;
    }

    const recovery = generateRecoveryCode();
    const passwordHash = await hashPassword(input.password);

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.studentUser.create({
        data: {
          username: input.username,
          email: input.email ?? null,
          passwordHash,
          recoveryCodeHash: recovery.hashed,
          nickname: input.nickname,
          region,
          districtCode,
          inviteCodeId,
          trustLevel: 'NEW',
        },
      });
      if (inviteCodeId) {
        await tx.inviteCode.update({
          where: { id: inviteCodeId },
          data: { usedCount: { increment: 1 } },
        });
      }
      return created;
    });

    await this.audit.log({
      actorType: 'USER',
      actorUserId: user.id,
      action: 'auth.register',
      targetType: 'student',
      targetId: user.id,
      detail: { inviteCode: inviteCodeId ? true : false },
      ipHash: hashIp(ip),
    });

    const token = await this.signToken(user.id, user.username, false);
    return {
      result: {
        profile: await this.toProfile(user.id),
        recoveryCode: recovery.plain,
      },
      token,
    };
  }

  /* ------------------------------ 登录 ------------------------------ */

  async login(input: LoginInput, ip: string): Promise<{ profile: StudentProfileDto; token: string }> {
    const key = input.identifier.toLowerCase();
    this.lockout.assert(key);

    const user = await this.prisma.studentUser.findFirst({
      where: {
        OR: [{ username: input.identifier }, { email: input.identifier.toLowerCase() }],
        deletedAt: null,
      },
      select: {
        id: true,
        username: true,
        passwordHash: true,
        status: true,
        trustLevel: true,
      },
    });

    const ok = user ? await verifyPassword(user.passwordHash, input.password) : false;
    if (!user || !ok) {
      this.lockout.recordFailure(key);
      // 统一错误文案，不泄露账号是否存在（规划 §7.3）。
      throw ApiException.invalidCredentials();
    }
    if (user.status === 'BANNED') {
      throw ApiException.forbidden('账号已被封禁，如有疑问请联系站点管理员');
    }

    this.lockout.reset(key);
    await this.prisma.studentUser.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    await this.audit.log({
      actorType: 'USER',
      actorUserId: user.id,
      action: 'auth.login',
      targetType: 'student',
      targetId: user.id,
      ipHash: hashIp(ip),
    });

    const token = await this.signToken(user.id, user.username, input.remember);
    return { profile: await this.toProfile(user.id), token };
  }

  async logout(studentId: string, ip: string): Promise<void> {
    await this.audit.log({
      actorType: 'USER',
      actorUserId: studentId,
      action: 'auth.logout',
      targetType: 'student',
      targetId: studentId,
      ipHash: hashIp(ip),
    });
  }

  /* ------------------------------ 资料 ------------------------------ */

  async toProfile(userId: string): Promise<StudentProfileDto> {
    const user = await this.prisma.studentUser.findUniqueOrThrow({ where: { id: userId } });
    const used = await this.questions.countToday(userId);
    return {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      region: user.region,
      districtCode: user.districtCode,
      email: user.email,
      emailVerified: user.emailVerifiedAt !== null,
      trustLevel: user.trustLevel,
      status: user.status,
      quotaPerDay: TRUST_LEVEL_QUOTA[user.trustLevel],
      quotaUsedToday: used,
      createdAt: user.createdAt.toISOString(),
    };
  }

  async patchProfile(
    studentId: string,
    input: ProfilePatchInput,
    ip: string,
  ): Promise<StudentProfileDto> {
    const data: Prisma.StudentUserUpdateInput = {};
    if (input.nickname !== undefined) data.nickname = input.nickname;
    if (input.region !== undefined) data.region = input.region;
    if (input.districtCode !== undefined) {
      data.district = input.districtCode
        ? { connect: { code: input.districtCode } }
        : { disconnect: true };
    }
    if (input.email !== undefined) {
      if (input.email === null) {
        data.email = null;
        data.emailVerifiedAt = null;
      } else {
        const taken = await this.prisma.studentUser.findFirst({
          where: { email: input.email, id: { not: studentId } },
          select: { id: true },
        });
        if (taken) throw ApiException.validation('该邮箱已被使用');
        data.email = input.email;
        data.emailVerifiedAt = null;
      }
    }

    await this.prisma.studentUser.update({ where: { id: studentId }, data });
    await this.audit.log({
      actorType: 'USER',
      actorUserId: studentId,
      action: 'auth.profile.update',
      targetType: 'student',
      targetId: studentId,
      ipHash: hashIp(ip),
    });
    return this.toProfile(studentId);
  }

  async changePassword(studentId: string, input: ChangePasswordInput, ip: string): Promise<void> {
    const user = await this.prisma.studentUser.findUniqueOrThrow({ where: { id: studentId } });
    if (!(await verifyPassword(user.passwordHash, input.oldPassword))) {
      throw ApiException.validation('当前密码不正确');
    }
    await this.prisma.studentUser.update({
      where: { id: studentId },
      data: { passwordHash: await hashPassword(input.newPassword) },
    });
    await this.audit.log({
      actorType: 'USER',
      actorUserId: studentId,
      action: 'auth.password.change',
      targetType: 'student',
      targetId: studentId,
      ipHash: hashIp(ip),
    });
  }

  /* ---------------------------- 找回密码 ---------------------------- */

  async forgotPassword(
    input: ForgotPasswordInput,
    ip: string,
  ): Promise<{ resetToken?: string; emailSent: boolean; smtpConfigured: boolean }> {
    const smtpConfigured = Boolean(process.env.SMTP_HOST);

    if (input.mode === 'recovery') {
      const user = await this.prisma.studentUser.findFirst({
        where: { username: input.username, deletedAt: null },
        select: { id: true, recoveryCodeHash: true },
      });
      const provided = normalizeRecoveryCode(input.recoveryCode ?? '');
      const valid =
        user?.recoveryCodeHash !== null &&
        user?.recoveryCodeHash !== undefined &&
        sha256(provided) === user.recoveryCodeHash;

      if (!user || !valid) {
        throw ApiException.validation('用户名或恢复码不正确');
      }

      const token = generateToken();
      await this.prisma.emailToken.create({
        data: {
          userId: user.id,
          type: 'RESET_PASSWORD',
          tokenHash: token.hashed,
          expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
        },
      });
      await this.audit.log({
        actorType: 'USER',
        actorUserId: user.id,
        action: 'auth.password.forgot',
        targetType: 'student',
        targetId: user.id,
        detail: { mode: 'recovery' },
        ipHash: hashIp(ip),
      });
      return { resetToken: token.plain, emailSent: false, smtpConfigured };
    }

    // 邮箱方式：无论账号是否存在都返回同样的结果，避免枚举。
    if (smtpConfigured && input.email) {
      const user = await this.prisma.studentUser.findFirst({
        where: { email: input.email, deletedAt: null },
        select: { id: true },
      });
      if (user) {
        const token = generateToken();
        await this.prisma.emailToken.create({
          data: {
            userId: user.id,
            type: 'RESET_PASSWORD',
            tokenHash: token.hashed,
            expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
          },
        });
        await this.sendMail(input.email, 'reset', token.plain);
      }
    }
    return { emailSent: smtpConfigured, smtpConfigured };
  }

  async resetPassword(input: ResetPasswordInput, ip: string): Promise<void> {
    const token = await this.prisma.emailToken.findUnique({
      where: { tokenHash: sha256(input.token) },
      select: { id: true, userId: true, type: true, expiresAt: true, usedAt: true },
    });
    if (!token || token.type !== 'RESET_PASSWORD' || token.usedAt || token.expiresAt < new Date()) {
      throw ApiException.validation('重置链接无效或已过期');
    }

    await this.prisma.$transaction([
      this.prisma.studentUser.update({
        where: { id: token.userId },
        data: { passwordHash: await hashPassword(input.newPassword) },
      }),
      this.prisma.emailToken.update({
        where: { id: token.id },
        data: { usedAt: new Date() },
      }),
    ]);

    this.lockout.clear();
    await this.audit.log({
      actorType: 'USER',
      actorUserId: token.userId,
      action: 'auth.password.reset',
      targetType: 'student',
      targetId: token.userId,
      ipHash: hashIp(ip),
    });
  }

  /* ---------------------------- 邮箱验证 ---------------------------- */

  async verifyEmail(token: string): Promise<void> {
    const record = await this.prisma.emailToken.findUnique({
      where: { tokenHash: sha256(token) },
      select: { id: true, userId: true, type: true, expiresAt: true, usedAt: true },
    });
    if (!record || record.type !== 'VERIFY_EMAIL' || record.usedAt || record.expiresAt < new Date()) {
      throw ApiException.validation('验证链接无效或已过期');
    }

    const user = await this.prisma.studentUser.findUniqueOrThrow({ where: { id: record.userId } });
    await this.prisma.$transaction([
      this.prisma.studentUser.update({
        where: { id: user.id },
        data: {
          emailVerifiedAt: new Date(),
          // 邮箱验证是新账号提升到 VERIFIED 的唯一自动途径（规划 §6.2）。
          trustLevel: user.trustLevel === 'NEW' ? 'VERIFIED' : user.trustLevel,
        },
      }),
      this.prisma.emailToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    ]);
  }

  async resendVerification(studentId: string): Promise<{ sent: boolean; smtpConfigured: boolean }> {
    const user = await this.prisma.studentUser.findUniqueOrThrow({ where: { id: studentId } });
    const smtpConfigured = Boolean(process.env.SMTP_HOST);
    if (!user.email || !smtpConfigured) return { sent: false, smtpConfigured };

    const token = generateToken();
    await this.prisma.emailToken.create({
      data: {
        userId: user.id,
        type: 'VERIFY_EMAIL',
        tokenHash: token.hashed,
        expiresAt: new Date(Date.now() + VERIFY_TOKEN_TTL_MS),
      },
    });
    await this.sendMail(user.email, 'verify', token.plain);
    return { sent: true, smtpConfigured };
  }

  /* ------------------------------ 注销 ------------------------------ */

  async deleteAccount(studentId: string, password: string, ip: string): Promise<void> {
    const user = await this.prisma.studentUser.findUniqueOrThrow({ where: { id: studentId } });
    if (!(await verifyPassword(user.passwordHash, password))) {
      throw ApiException.validation('密码不正确');
    }

    await this.prisma.$transaction([
      // 历史问题保留但匿名化：作者显示为「已注销用户」（昵称置空由前端兜底）。
      this.prisma.question.updateMany({
        where: { userId: studentId },
        data: { userId: null, nickname: null },
      }),
      this.prisma.emailToken.deleteMany({ where: { userId: studentId } }),
      this.prisma.studentUser.update({
        where: { id: studentId },
        data: {
          username: `deleted_${studentId.slice(-10)}`,
          email: null,
          emailVerifiedAt: null,
          recoveryCodeHash: null,
          nickname: '已注销用户',
          region: null,
          districtCode: null,
          status: 'DELETED',
          deletedAt: new Date(),
        },
      }),
    ]);

    await this.audit.log({
      actorType: 'USER',
      actorUserId: studentId,
      action: 'auth.account.delete',
      targetType: 'student',
      targetId: studentId,
      ipHash: hashIp(ip),
    });
  }

  /* ------------------------------ 工具 ------------------------------ */

  private async signToken(userId: string, username: string, remember: boolean): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId, username },
      {
        secret: process.env.JWT_USER_SECRET ?? 'dev-insecure-user-secret',
        audience: JWT_USER_AUDIENCE,
        expiresIn: remember ? '7d' : '1d',
      },
    );
  }

  private async sendMail(to: string, kind: 'reset' | 'verify', token: string): Promise<void> {
    // 邮件发送依赖 SMTP 配置；未配置时调用方已提前返回，不会走到这里。
    const { createTransport } = await import('nodemailer');
    const transporter = createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 465),
      secure: Number(process.env.SMTP_PORT ?? 465) === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
    const origin = process.env.PUBLIC_ORIGIN ?? '';
    const path = kind === 'reset' ? 'reset-password' : 'verify-email';
    await transporter.sendMail({
      from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
      to,
      subject: kind === 'reset' ? '云桥平台 · 重置密码' : '云桥平台 · 验证邮箱',
      text: `请打开以下链接完成操作（${kind === 'reset' ? '1 小时' : '24 小时'}内有效）：\n${origin}/${path}?token=${token}`,
    });
  }
}
