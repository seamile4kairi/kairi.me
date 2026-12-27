import type { APIRoute } from 'astro';
import { getApprovedSessionCookie, MEDIA_VERIFY_TTL_MS } from '../../../lib/auth-session';
import { getPrivateMediaFile } from '../../../lib/private-store';

export const prerender = false;

export const GET: APIRoute = async ({ params, cookies }) => {
  const session = getApprovedSessionCookie(cookies);
  const now = Date.now();

  if (
    !session ||
    (session.e !== null && now > session.e) ||
    now - session.v > MEDIA_VERIFY_TTL_MS
  ) {
    return new Response('Unauthorized', {
      status: 401,
      headers: {
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const fileName = params.file ?? '';
  const data = await getPrivateMediaFile(fileName);
  if (!data) {
    return new Response('Not Found', {
      status: 404,
      headers: {
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  return new Response(new Uint8Array(data), {
    status: 200,
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'private, no-store, max-age=0',
      Vary: 'Cookie',
      'X-Content-Type-Options': 'nosniff',
    },
  });
};
