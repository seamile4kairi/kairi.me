import type { APIRoute } from 'astro';
import {
  checkRateLimit,
  clearAuthCookies,
  clearPendingCookie,
  getApprovedSessionCookie,
  getClientIp,
  getPendingSessionCookie,
  jsonNoStore,
  SESSION_REVERIFY_TTL_MS,
  setApprovedSessionCookie,
} from '../../../lib/auth-session';
import { verifyAuthKey } from '../../../lib/notion-auth';
import { getPrivateTopicsMap } from '../../../lib/private-store';

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url }) => {
  const forceReverify = url.searchParams.get('reverify') === '1';
  const approved = getApprovedSessionCookie(cookies);

  if (approved) {
    const now = Date.now();
    if (approved.e !== null && now > approved.e) {
      clearAuthCookies(cookies, url);
      return jsonNoStore({ status: 'locked', reason: 'expired' });
    }

    const needsReverify = forceReverify || now - approved.v > SESSION_REVERIFY_TTL_MS;
    if (needsReverify) {
      try {
        const result = await verifyAuthKey(approved.k);
        if (result.state === 'approved') {
          setApprovedSessionCookie(cookies, url, {
            k: result.authId,
            v: Date.now(),
            e: result.expiresAtMs,
          });
          const secrets = await getPrivateTopicsMap();
          return jsonNoStore({
            status: 'approved',
            expiresAt: result.expiresAtMs,
            secrets,
          });
        }

        clearAuthCookies(cookies, url);
        return jsonNoStore({
          status: 'locked',
          reason: result.state === 'expired' ? 'expired' : 'revoked',
        });
      } catch (err) {
        console.error('[api/auth/session] Re-verification error:', err);
        return jsonNoStore(
          { status: 'error', message: '認証状態の再確認に失敗しました。' },
          500,
        );
      }
    }

    const secrets = await getPrivateTopicsMap();
    return jsonNoStore({
      status: 'approved',
      expiresAt: approved.e,
      secrets,
    });
  }

  const pending = getPendingSessionCookie(cookies);
  if (pending) {
    const ip = getClientIp(request);
    const rate = checkRateLimit({
      namespace: 'auth-pending-check',
      ip,
      limit: 30,
      windowMs: 60 * 1000,
    });

    if (!rate.allowed) {
      return jsonNoStore({
        status: 'pending',
        requestId: pending.k,
        inviteUrl: `${url.origin}/?key=${pending.k}`,
      });
    }

    try {
      const result = await verifyAuthKey(pending.k);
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
          upgradedFromPending: true,
        });
      }

      if (result.state === 'pending') {
        return jsonNoStore({
          status: 'pending',
          requestId: pending.k,
          inviteUrl: `${url.origin}/?key=${pending.k}`,
        });
      }

      clearPendingCookie(cookies, url);
      return jsonNoStore({ status: 'locked' });
    } catch (err) {
      console.error('[api/auth/session] Pending status check error:', err);
      return jsonNoStore({
        status: 'pending',
        requestId: pending.k,
        inviteUrl: `${url.origin}/?key=${pending.k}`,
      });
    }
  }

  return jsonNoStore({ status: 'locked' });
};
