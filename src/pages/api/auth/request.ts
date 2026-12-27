import type { APIRoute } from 'astro';
import {
  checkRateLimit,
  getClientIp,
  jsonNoStore,
  setPendingSessionCookie,
} from '../../../lib/auth-session';
import { createAccessRequest } from '../../../lib/notion-auth';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, url }) => {
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) {
    return jsonNoStore({ status: 'error', message: '不正なリクエスト元です。' }, 403);
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit({
    namespace: 'auth-request',
    ip,
    limit: 5,
    windowMs: 10 * 60 * 1000,
  });
  if (!rate.allowed) {
    return jsonNoStore(
      {
        status: 'error',
        message: '短時間に複数回の申請が行われました。しばらく時間を空けてお試しください。',
      },
      429,
      { 'Retry-After': String(rate.retryAfterSec) },
    );
  }

  let body: { name?: unknown; note?: unknown; requestedTopicId?: unknown; website?: unknown };
  try {
    body = (await request.json()) as {
      name?: unknown;
      note?: unknown;
      requestedTopicId?: unknown;
      website?: unknown;
    };
  } catch {
    return jsonNoStore({ status: 'error', message: 'リクエスト形式が不正です。' }, 400);
  }

  // Honeypot（ボット対策の隠し項目）が埋まっている場合は Notion へ書き込まず拒否
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return jsonNoStore({ status: 'error', message: '入力内容を確認してください。' }, 400);
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 2) {
    return jsonNoStore(
      { status: 'error', message: 'お名前・ご所属を 2 文字以上でご入力ください。' },
      400,
    );
  }
  if (name.length > 100) {
    return jsonNoStore(
      { status: 'error', message: 'お名前・ご所属は 100 文字以内でご入力ください。' },
      400,
    );
  }

  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if (note.length > 1000) {
    return jsonNoStore(
      { status: 'error', message: '備考・ご用件は 1,000 文字以内でご入力ください。' },
      400,
    );
  }

  const requestedTopicId =
    typeof body.requestedTopicId === 'string' ? body.requestedTopicId.trim() : undefined;

  try {
    const created = await createAccessRequest({ name, note, requestedTopicId });
    setPendingSessionCookie(cookies, url, created.requestId);

    return jsonNoStore(
      {
        status: 'pending',
        requestId: created.requestId,
        inviteUrl: `${url.origin}/?key=${created.requestId}`,
      },
      201,
    );
  } catch (err) {
    console.error('[api/auth/request] Failed to create access request:', err);
    return jsonNoStore(
      {
        status: 'error',
        message: '申請の送信に失敗しました。時間をおいて再度お試しください。',
      },
      500,
    );
  }
};
