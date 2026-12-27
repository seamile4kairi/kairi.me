import type { APIRoute } from 'astro';
import { clearAuthCookies, jsonNoStore } from '../../../lib/auth-session';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, url }) => {
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) {
    return jsonNoStore({ status: 'error', message: '不正なリクエスト元です。' }, 403);
  }

  clearAuthCookies(cookies, url);
  return jsonNoStore({ status: 'locked' });
};
