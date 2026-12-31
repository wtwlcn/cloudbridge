import { describe, expect, it } from 'vitest';
import {
  createQuestionSchema,
  registerSchema,
  TRUST_LEVEL_QUOTA,
  DISTRICTS,
} from '@yunqiao/shared';

describe('共享 schema：注册', () => {
  const base = {
    username: 'student_01',
    password: 'Passw0rd!',
    confirmPassword: 'Passw0rd!',
    nickname: '小飞机',
    agreeTerms: true as const,
    website: '',
  };

  it('最小可用输入通过', () => {
    expect(registerSchema.safeParse(base).success).toBe(true);
  });

  it('两次密码不一致被拒', () => {
    const res = registerSchema.safeParse({ ...base, confirmPassword: 'other1234' });
    expect(res.success).toBe(false);
  });

  it('弱密码被拒', () => {
    expect(registerSchema.safeParse({ ...base, password: '12345678', confirmPassword: '12345678' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: 'abcdefgh', confirmPassword: 'abcdefgh' }).success).toBe(false);
  });

  it('分区与地区不匹配被拒', () => {
    const res = registerSchema.safeParse({ ...base, region: 'HK', districtCode: 'MO-FAT' });
    expect(res.success).toBe(false);
  });

  it('未勾选同意条款被拒', () => {
    expect(registerSchema.safeParse({ ...base, agreeTerms: false }).success).toBe(false);
  });
});

describe('共享 schema：提问', () => {
  const base = {
    region: 'HK',
    districtCode: 'HK-CW',
    title: '飞机为什么不会掉下来？',
    content: '我在物理课学到重力，但飞机那么重……',
    topic: 'PRINCIPLES',
    sourceLocale: 'ZH_CN',
    website: '',
    elapsedMs: 4200,
  };

  it('合法输入通过', () => {
    expect(createQuestionSchema.safeParse(base).success).toBe(true);
  });

  it('蜜罐非空被拒', () => {
    expect(createQuestionSchema.safeParse({ ...base, website: 'http://spam' }).success).toBe(false);
  });

  it('提交过快被拒', () => {
    expect(createQuestionSchema.safeParse({ ...base, elapsedMs: 100 }).success).toBe(false);
  });

  it('标题过短、正文过短被拒', () => {
    expect(createQuestionSchema.safeParse({ ...base, title: '短' }).success).toBe(false);
    expect(createQuestionSchema.safeParse({ ...base, content: '太短' }).success).toBe(false);
  });

  it('分区不属于地区被拒', () => {
    expect(createQuestionSchema.safeParse({ ...base, districtCode: 'MO-FAT' }).success).toBe(false);
  });

  it('未知字段被拒', () => {
    expect(createQuestionSchema.safeParse({ ...base, extra: 1 }).success).toBe(false);
  });
});

describe('分区字典与配额', () => {
  it('香港 18 区 + 其他，澳门 8 单元 + 其他，广东 21 市 + 其他（大湾区 9 市）', () => {
    const hk = DISTRICTS.filter((d) => d.region === 'HK' && d.onMap);
    const mo = DISTRICTS.filter((d) => d.region === 'MO' && d.onMap);
    const gd = DISTRICTS.filter((d) => d.region === 'GD' && d.onMap);
    expect(hk.length).toBe(18);
    expect(mo.length).toBe(8);
    expect(gd.length).toBe(21);
    expect(gd.filter((d) => d.gba).map((d) => d.code).sort()).toEqual([
      'GD-DG', 'GD-FS', 'GD-GZ', 'GD-HZ', 'GD-JM', 'GD-SZ', 'GD-ZH', 'GD-ZQ', 'GD-ZS',
    ]);
    expect(DISTRICTS.filter((d) => !d.onMap).map((d) => d.code).sort()).toEqual(['GD-OT', 'HK-OT', 'MO-OT']);
  });

  it('信任等级配额 NEW 1 / VERIFIED 3 / TRUSTED 5', () => {
    expect(TRUST_LEVEL_QUOTA).toEqual({ NEW: 1, VERIFIED: 3, TRUSTED: 5 });
  });
});
