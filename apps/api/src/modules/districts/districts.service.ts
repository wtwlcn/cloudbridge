import { Injectable } from '@nestjs/common';
import type { DistrictDto } from '@yunqiao/shared';
import { DISTRICTS } from '@yunqiao/shared';
import { PrismaService } from '../../prisma/prisma.service';

const ON_MAP = new Set(DISTRICTS.filter((d) => d.onMap).map((d) => d.code));

@Injectable()
export class DistrictsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<DistrictDto[]> {
    const rows = await this.prisma.district.findMany({
      orderBy: [{ region: 'asc' }, { sortOrder: 'asc' }],
    });
    return rows.map((row) => ({
      code: row.code,
      region: row.region,
      nameZhCn: row.nameZhCn,
      nameZhTw: row.nameZhTw,
      nameEn: row.nameEn,
      onMap: ON_MAP.has(row.code),
    }));
  }
}
