import { Injectable } from '@nestjs/common';
import type { AuditActor, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditInput {
  actorType: AuditActor;
  actorAdminId?: string | null;
  actorUserId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  detail?: Prisma.InputJsonValue;
  ipHash?: string | null;
}

/** 所有状态变更都留痕（规划 §8.3 第 7 条）。 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(input: AuditInput): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        actorType: input.actorType,
        actorAdminId: input.actorAdminId ?? null,
        actorUserId: input.actorUserId ?? null,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        detail: input.detail ?? undefined,
        ipHash: input.ipHash ?? null,
      },
    });
  }
}
