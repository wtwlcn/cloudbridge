import { Injectable } from '@nestjs/common';
import type { SensitiveHitDto } from '@yunqiao/shared';
import { PrismaService } from '../prisma/prisma.service';

const CACHE_TTL_MS = 60_000;

interface Word {
  word: string;
  category: string;
}

/** 敏感词只作提示，不自动拒绝（规划 §8.6）。 */
@Injectable()
export class SensitiveWordsService {
  private cache: { words: Word[]; expiresAt: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  private async load(): Promise<Word[]> {
    if (this.cache && this.cache.expiresAt > Date.now()) return this.cache.words;
    const rows = await this.prisma.sensitiveWord.findMany({
      where: { enabled: true },
      select: { word: true, category: true },
    });
    const words = rows.map((row) => ({ word: row.word, category: row.category }));
    this.cache = { words, expiresAt: Date.now() + CACHE_TTL_MS };
    return words;
  }

  async findHits(text: string): Promise<SensitiveHitDto[]> {
    const words = await this.load();
    const lower = text.toLowerCase();
    return words
      .filter((w) => w.word.length > 0 && lower.includes(w.word.toLowerCase()))
      .map((w) => ({ word: w.word, category: w.category }));
  }

  invalidate(): void {
    this.cache = null;
  }
}
