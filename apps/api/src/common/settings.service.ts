import { Injectable } from '@nestjs/common';
import type { SiteSettingsDto } from '@yunqiao/shared';
import { SETTING_DEFAULTS, SETTING_KEYS, type SettingKey } from '@yunqiao/shared';
import { PrismaService } from '../prisma/prisma.service';

const CACHE_TTL_MS = 30_000;

@Injectable()
export class SettingsService {
  private cache: { value: SiteSettingsDto; expiresAt: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async getAll(): Promise<SiteSettingsDto> {
    if (this.cache && this.cache.expiresAt > Date.now()) return this.cache.value;

    const rows = await this.prisma.setting.findMany();
    const stored = new Map<string, unknown>(rows.map((row) => [row.key, row.value]));

    const value: Record<string, unknown> = {};
    for (const key of SETTING_KEYS) {
      const fallback = SETTING_DEFAULTS[key];
      const raw = stored.get(key);
      value[key] = raw === undefined || raw === null ? fallback : raw;
    }

    const settings = value as unknown as SiteSettingsDto;
    this.cache = { value: settings, expiresAt: Date.now() + CACHE_TTL_MS };
    return settings;
  }

  async update(patch: Partial<SiteSettingsDto>): Promise<SiteSettingsDto> {
    const entries = Object.entries(patch).filter(([, v]) => v !== undefined) as [
      SettingKey,
      unknown,
    ][];

    await this.prisma.$transaction(
      entries.map(([key, value]) =>
        this.prisma.setting.upsert({
          where: { key },
          create: { key, value: value as never },
          update: { value: value as never },
        }),
      ),
    );

    this.cache = null;
    return this.getAll();
  }

  invalidate(): void {
    this.cache = null;
  }
}
