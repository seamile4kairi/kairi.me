import { createHmac, timingSafeEqual } from 'node:crypto';
import type { AstroCookies } from 'astro';

export const AUTH_COOKIE_NAME = 'kairi_auth';
export const PENDING_COOKIE_NAME = 'kairi_pending';

/** ページ表示時のセッション確認で、Notion を再検証するまでの間隔（5分） */
export const SESSION_REVERIFY_TTL_MS = 5 * 60 * 1000;

/** 画像配信 API が Notion へ毎回問い合わせず署名付き Cookie のみで通す猶予時間（30分） */
export const MEDIA_VERIFY_TTL_MS = 30 * 60 * 1000;

/** Cookie のデフォルト最大保持期間（30日。ExpiresAt がある場合はそちらを上限にする） */
const DEFAULT_SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60;
const PENDING_MAX_AGE_SEC = 30 * 24 * 60 * 60;

export interface ApprovedSessionPayload {
  /** 正規化済み Notion Auth ページ ID（32桁小文字hex） */
  k: string;
  /** 最後に Notion API で承認・有効性を検証した Unix ms */
  v: number;
  /** 有効期限 Unix ms（無期限なら null） */
  e: number | null;
}

export interface PendingSessionPayload {
  /** 申請作成された Notion Auth ページ ID（32桁小文字hex） */
  k: string;
  /** 作成・保存 Unix ms */
  t: number;
}

function getSessionSecret(): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const secret = metaEnv?.AUTH_SESSION_SECRET ?? process.env.AUTH_SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      'Missing or too short AUTH_SESSION_SECRET environment variable (minimum 16 chars recommended).',
    );
  }
  return secret;
}

function signData(encodedPayload: string, secret: string): string {
  return createHmac('sha256', secret).update(encodedPayload).digest('base64url');
}

function encodeSignedToken(payload: object): string {
  const secret = getSessionSecret();
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const signature = signData(encoded, secret);
  return `${encoded}.${signature}`;
}

function decodeSignedToken<T>(token: string | undefined): T | null {
  if (!token) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx !== token.lastIndexOf('.')) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  let expectedSig: string;
  try {
    expectedSig = signData(encoded, getSessionSecret());
  } catch {
    return null;
  }

  const sigBuf = Buffer.from(sig, 'utf-8');
  const expectedBuf = Buffer.from(expectedSig, 'utf-8');
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as T;
  } catch {
    return null;
  }
}

export function shouldUseSecureCookie(requestUrl: URL): boolean {
  const host = requestUrl.hostname;
  if (requestUrl.protocol === 'https:') return true;
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') {
    return false;
  }
  return true;
}

export function setApprovedSessionCookie(
  cookies: AstroCookies,
  requestUrl: URL,
  payload: ApprovedSessionPayload,
): void {
  const now = Date.now();
  let maxAge = DEFAULT_SESSION_MAX_AGE_SEC;
  if (payload.e !== null) {
    const remainingSec = Math.floor((payload.e - now) / 1000);
    if (remainingSec <= 0) {
      clearAuthCookies(cookies, requestUrl);
      return;
    }
    maxAge = Math.min(maxAge, remainingSec);
  }

  cookies.set(AUTH_COOKIE_NAME, encodeSignedToken(payload), {
    httpOnly: true,
    secure: shouldUseSecureCookie(requestUrl),
    sameSite: 'lax',
    path: '/',
    maxAge,
  });
}

export function getApprovedSessionCookie(cookies: AstroCookies): ApprovedSessionPayload | null {
  const token = cookies.get(AUTH_COOKIE_NAME)?.value;
  const parsed = decodeSignedToken<ApprovedSessionPayload>(token);
  if (
    !parsed ||
    typeof parsed.k !== 'string' ||
    !/^[0-9a-f]{32}$/.test(parsed.k) ||
    typeof parsed.v !== 'number' ||
    (parsed.e !== null && typeof parsed.e !== 'number')
  ) {
    return null;
  }
  return parsed;
}

export function setPendingSessionCookie(
  cookies: AstroCookies,
  requestUrl: URL,
  requestId: string,
): void {
  const payload: PendingSessionPayload = { k: requestId, t: Date.now() };
  cookies.set(PENDING_COOKIE_NAME, encodeSignedToken(payload), {
    httpOnly: true,
    secure: shouldUseSecureCookie(requestUrl),
    sameSite: 'lax',
    path: '/',
    maxAge: PENDING_MAX_AGE_SEC,
  });
}

export function getPendingSessionCookie(cookies: AstroCookies): PendingSessionPayload | null {
  const token = cookies.get(PENDING_COOKIE_NAME)?.value;
  const parsed = decodeSignedToken<PendingSessionPayload>(token);
  if (
    !parsed ||
    typeof parsed.k !== 'string' ||
    !/^[0-9a-f]{32}$/.test(parsed.k) ||
    typeof parsed.t !== 'number'
  ) {
    return null;
  }
  return parsed;
}

export function clearAuthCookies(cookies: AstroCookies, requestUrl: URL): void {
  const opts = {
    httpOnly: true,
    secure: shouldUseSecureCookie(requestUrl),
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 0,
  };
  cookies.set(AUTH_COOKIE_NAME, '', opts);
  cookies.set(PENDING_COOKIE_NAME, '', opts);
}

export function clearPendingCookie(cookies: AstroCookies, requestUrl: URL): void {
  cookies.set(PENDING_COOKIE_NAME, '', {
    httpOnly: true,
    secure: shouldUseSecureCookie(requestUrl),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

// ---------------------------------------------------------------------------
// 簡易インメモリ IP レートリミット（同一関数インスタンス内の連打・総当たり抑止）
// ---------------------------------------------------------------------------

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

export function getClientIp(request: Request): string {
  const netlifyIp = request.headers.get('x-nf-client-connection-ip');
  if (netlifyIp) return netlifyIp.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'unknown';
}

export function checkRateLimit(params: {
  namespace: string;
  ip: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const key = `${params.namespace}:${params.ip}`;

  // メモリ膨張防止の簡易スイープ
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }

  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + params.windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (current.count >= params.limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function jsonNoStore(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}
