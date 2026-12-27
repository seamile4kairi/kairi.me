import type { APIRoute } from 'astro';
import {
  checkRateLimit,
  clearAuthCookies,
  clearPendingCookie,
  getClientIp,
  jsonNoStore,
  setApprovedSessionCookie,
  setPendingSessionCookie,
} from '../../../lib/auth-session';
import { verifyAuthKey } from '../../../lib/notion-auth';
import { getPrivateTopicsMap } from '../../../lib/private-store';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, url }) => {
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) {
    return jsonNoStore({ status: 'error', message: '不正なリクエスト元です。' }, 403);
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit({
    namespace: 'auth-unlock',
    ip,
    limit: 20,
    windowMs: 60 * 1000,
  });
  if (!rate.allowed) {
    return jsonNoStore(
      {
        status: 'error',
        message: 'アクセスが集中しています。しばらく待ってから再度お試しください。',
      },
      429,
      { 'Retry-After': String(rate.retryAfterSec) },
    );
  }

  let body: { key?: unknown };
  try {
    body = (await request.json()) as { key?: unknown };
  } catch {
    return jsonNoStore({ status: 'invalid', message: 'リクエスト形式が不正です。' }, 400);
  }

  const rawKey = typeof body.key === 'string' ? body.key.trim() : '';
  if (!rawKey) {
    return jsonNoStore({ status: 'invalid', message: '閲覧キーが指定されていません。' }, 400);
  }

  try {
    const result = await verifyAuthKey(rawKey);

    if (result.state === 'approved') {
      setApprovedSessionCookie(cookies, url, {
        k: result.authId,
        v: Date.now(),
        e: result.expiresAtMs,
      });
      clearPendingCookie(cookies, url);
      const secrets = await getPrivateTopicsMap();
      return jsonNoStore({
        status: 'approved',
        expiresAt: result.expiresAtMs,
        secrets,
      });
    }

    if (result.state === 'pending') {
      clearAuthCookies(cookies, url);
      setPendingSessionCookie(cookies, url, result.authId);
      return jsonNoStore({
        status: 'pending',
        requestId: result.authId,
        inviteUrl: `${url.origin}/?key=${result.authId}`,
        message: '現在承認待ちです。承認後にこのページを再読み込みすると自動的にロック解除されます。',
      });
    }

    clearAuthCookies(cookies, url);
    if (result.state === 'expired') {
      return jsonNoStore(
        {
          status: 'expired',
          message: 'この閲覧リンクの有効期限が切れています。必要な場合は再度閲覧申請を行ってください。',
        },
        401,
      );
    }

    return jsonNoStore(
      {
        status: 'invalid',
        message: '閲覧キーが無効、または取り消されています。',
      },
      401,
    );
  } catch (err) {
    console.error('[api/auth/unlock] Verification error:', err);
    return jsonNoStore(
      {
        status: 'error',
        message: '認証の確認中にエラーが発生しました。時間をおいて再度お試しください。',
      },
      500,
    );
  }
};
