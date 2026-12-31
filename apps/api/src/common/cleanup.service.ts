import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from './rate-limit.service';

/** 每日 03:00（香港时间）清理过期令牌、过期邀请码与限流桶（规划 §5.5）。 */
@Injectable()
export class CleanupService {
  private readonly logger = new Logger(CleanupService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly limiter: RateLimitService,
  ) {}

  @Cron('0 3 * * *', { timeZone: 'Asia/Hong_Kong' })
  async daily(): Promise<void> {
    const now = new Date();
    const [tokens, invites] = await Promise.all([
      this.prisma.emailToken.deleteMany({ where: { expiresAt: { lt: now } } }),
      this.prisma.inviteCode.updateMany({
        where: { expiresAt: { lt: now }, isActive: true },
        data: { isActive: false },
      }),
    ]);
    this.limiter.sweep();
    this.logger.log(`清理完成：过期令牌 ${tokens.count} 条，停用过期邀请码 ${invites.count} 个`);
  }
}
