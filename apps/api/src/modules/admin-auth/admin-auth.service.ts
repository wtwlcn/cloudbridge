import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AdminLoginInput, AdminProfileDto } from '@yunqiao/shared';
import { AuditService } from '../../common/audit.service';
import { verifyPassword } from '../../common/crypto';
import { ApiException } from '../../common/errors';
import { hashIp } from '../../common/ip';
import { LoginLockout } from '../../common/login-lock';
import { JWT_ADMIN_AUDIENCE } from '../../common/admin-auth.guard';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AdminAuthService {
  private readonly lockout = new LoginLockout();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
  ) {}

  async login(input: AdminLoginInput, ip: string): Promise<{ profile: AdminProfileDto; token: string }> {
    const key = input.username.toLowerCase();
    this.lockout.assert(key);

    const admin = await this.prisma.adminUser.findUnique({ where: { username: input.username } });
    const ok = admin ? await verifyPassword(admin.passwordHash, input.password) : false;
    if (!admin || !ok || !admin.isActive) {
      this.lockout.recordFailure(key);
      throw ApiException.invalidCredentials();
    }

    this.lockout.reset(key);
    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'admin.login',
      targetType: 'admin',
      targetId: admin.id,
      ipHash: hashIp(ip),
    });

    const token = await this.jwt.signAsync(
      { sub: admin.id, username: admin.username },
      {
        secret: process.env.JWT_ADMIN_SECRET ?? 'dev-insecure-admin-secret',
        audience: JWT_ADMIN_AUDIENCE,
        expiresIn: '8h',
      },
    );

    return {
      profile: {
        id: admin.id,
        username: admin.username,
        displayName: admin.displayName,
        role: admin.role,
      },
      token,
    };
  }

  async logout(adminId: string, ip: string): Promise<void> {
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: adminId,
      action: 'admin.logout',
      targetType: 'admin',
      targetId: adminId,
      ipHash: hashIp(ip),
    });
  }

  async me(adminId: string): Promise<AdminProfileDto> {
    const admin = await this.prisma.adminUser.findUniqueOrThrow({ where: { id: adminId } });
    return {
      id: admin.id,
      username: admin.username,
      displayName: admin.displayName,
      role: admin.role,
    };
  }
}
