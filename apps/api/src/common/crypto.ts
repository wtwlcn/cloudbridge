import { createHash, randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';

/** Argon2id 参数：内存 19MiB、3 轮、并行度 1（OWASP 推荐档位）。 */
const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 3,
  parallelism: 1,
};

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, ARGON2_OPTIONS);
}

export async function verifyPassword(digest: string, plain: string): Promise<boolean> {
  try {
    return await verify(digest, plain);
  } catch {
    return false;
  }
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** 生成一次性令牌（邮箱验证 / 密码重置 / 恢复码），返回明文与哈希。 */
export function generateToken(bytes = 24): { plain: string; hashed: string } {
  const plain = randomBytes(bytes).toString('base64url');
  return { plain, hashed: sha256(plain) };
}

/** 恢复码：分组便于抄写，例如 ABCD-EFGH-JKLM-NPQR。 */
export function generateRecoveryCode(): { plain: string; hashed: string } {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const raw = randomBytes(16);
  let out = '';
  for (let i = 0; i < 16; i += 1) {
    out += alphabet[raw[i]! % alphabet.length];
    if (i % 4 === 3 && i !== 15) out += '-';
  }
  return { plain: out, hashed: sha256(out.replace(/-/g, '')) };
}

export function normalizeRecoveryCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}
