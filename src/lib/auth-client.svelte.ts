import type { PrivateTopicSecret, TopicItem } from '../types/topic';

export type AuthStatus = 'loading' | 'locked' | 'pending' | 'approved';

export interface AuthNotice {
  type: 'info' | 'success' | 'error';
  text: string;
}

export const authState = $state<{
  status: AuthStatus;
  secrets: Record<string, PrivateTopicSecret>;
  expiresAt: number | null;
  pendingRequestId: string | null;
  pendingInviteUrl: string | null;
  notice: AuthNotice | null;
  busy: boolean;
}>({
  status: 'loading',
  secrets: {},
  expiresAt: null,
  pendingRequestId: null,
  pendingInviteUrl: null,
  notice: null,
  busy: false,
});

interface UnlockApiResponse {
  status: 'approved' | 'pending' | 'expired' | 'invalid' | 'error';
  expiresAt?: number | null;
  secrets?: Record<string, PrivateTopicSecret>;
  requestId?: string;
  inviteUrl?: string;
  message?: string;
}

interface SessionApiResponse {
  status: 'approved' | 'pending' | 'locked' | 'error';
  expiresAt?: number | null;
  secrets?: Record<string, PrivateTopicSecret>;
  requestId?: string;
  inviteUrl?: string;
  reason?: 'expired' | 'revoked';
  upgradedFromPending?: boolean;
  message?: string;
}

let initPromise: Promise<void> | null = null;
let pageshowRegistered = false;

function stripKeyFromAddressBar(): string | null {
  if (typeof window === 'undefined') return null;
  const currentUrl = new URL(window.location.href);
  const key = currentUrl.searchParams.get('key');
  if (!key) return null;

  currentUrl.searchParams.delete('key');
  const nextSearch = currentUrl.searchParams.toString();
  const cleanUrl = `${currentUrl.pathname}${nextSearch ? `?${nextSearch}` : ''}${currentUrl.hash}`;
  window.history.replaceState(window.history.state, '', cleanUrl);
  return key.trim();
}

export function initAuth(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();

  if (!pageshowRegistered) {
    pageshowRegistered = true;
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) {
        void fetchSession(false);
      }
    });
  }

  if (initPromise) return initPromise;

  initPromise = (async () => {
    const keyFromUrl = stripKeyFromAddressBar();
    if (keyFromUrl) {
      await unlockWithKey(keyFromUrl);
      return;
    }
    await fetchSession(false);
  })();

  return initPromise;
}

async function unlockWithKey(key: string): Promise<void> {
  authState.busy = true;
  try {
    const res = await fetch('/api/auth/unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ key }),
    });
    const data = (await res.json()) as UnlockApiResponse;

    if (res.ok && data.status === 'approved') {
      authState.status = 'approved';
      authState.secrets = data.secrets ?? {};
      authState.expiresAt = data.expiresAt ?? null;
      authState.pendingRequestId = null;
      authState.pendingInviteUrl = null;
      authState.notice = {
        type: 'success',
        text: '閲覧キーを確認しました。すべての限定公開トピックスを表示しています。',
      };
      return;
    }

    if (res.ok && data.status === 'pending') {
      authState.status = 'pending';
      authState.secrets = {};
      authState.expiresAt = null;
      authState.pendingRequestId = data.requestId ?? null;
      authState.pendingInviteUrl = data.inviteUrl ?? null;
      authState.notice = {
        type: 'info',
        text:
          data.message ??
          'この閲覧申請は現在承認待ちです。承認後に再読み込みすると自動的にロック解除されます。',
      };
      return;
    }

    authState.status = 'locked';
    authState.secrets = {};
    authState.expiresAt = null;
    authState.pendingRequestId = null;
    authState.pendingInviteUrl = null;
    authState.notice = {
      type: 'error',
      text: data.message ?? '閲覧キーが無効、または有効期限が切れています。',
    };
  } catch {
    authState.status = 'locked';
    authState.secrets = {};
    authState.notice = {
      type: 'error',
      text: '認証の確認中に通信エラーが発生しました。時間をおいて再度お試しください。',
    };
  } finally {
    authState.busy = false;
  }
}

export async function fetchSession(reverify = false): Promise<AuthStatus> {
  if (typeof window === 'undefined') return authState.status;
  authState.busy = true;
  try {
    const endpoint = reverify ? '/api/auth/session?reverify=1' : '/api/auth/session';
    const res = await fetch(endpoint, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });

    if (!res.ok) {
      authState.status = 'locked';
      authState.secrets = {};
      return 'locked';
    }

    const data = (await res.json()) as SessionApiResponse;
    if (data.status === 'approved') {
      authState.status = 'approved';
      authState.secrets = data.secrets ?? {};
      authState.expiresAt = data.expiresAt ?? null;
      authState.pendingRequestId = null;
      authState.pendingInviteUrl = null;
      if (data.upgradedFromPending || reverify) {
        authState.notice = {
          type: 'success',
          text: '閲覧申請が承認されました。すべての限定公開トピックスを表示しています。',
        };
      }
      return 'approved';
    }

    if (data.status === 'pending') {
      authState.status = 'pending';
      authState.secrets = {};
      authState.expiresAt = null;
      authState.pendingRequestId = data.requestId ?? null;
      authState.pendingInviteUrl = data.inviteUrl ?? null;
      if (reverify) {
        authState.notice = {
          type: 'info',
          text: '現在まだ承認待ちの状態です。承認後にもう一度お試しください。',
        };
      }
      return 'pending';
    }

    authState.status = 'locked';
    authState.secrets = {};
    authState.expiresAt = null;
    authState.pendingRequestId = null;
    authState.pendingInviteUrl = null;

    if (data.reason === 'expired') {
      authState.notice = {
        type: 'info',
        text: '閲覧セッションの有効期限が切れたため、限定公開トピックスを再ロックしました。',
      };
    } else if (data.reason === 'revoked') {
      authState.notice = {
        type: 'info',
        text: '閲覧権限が取り消されたため、限定公開トピックスを再ロックしました。',
      };
    }

    return 'locked';
  } catch {
    authState.status = 'locked';
    authState.secrets = {};
    return 'locked';
  } finally {
    authState.busy = false;
  }
}

export async function lockSession(): Promise<void> {
  if (typeof window === 'undefined') return;
  authState.busy = true;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
    });
  } finally {
    authState.status = 'locked';
    authState.secrets = {};
    authState.expiresAt = null;
    authState.pendingRequestId = null;
    authState.pendingInviteUrl = null;
    authState.notice = {
      type: 'info',
      text: '限定公開トピックスをロック状態に戻しました。',
    };
    authState.busy = false;
  }
}

export function setPendingRequest(requestId: string, inviteUrl: string): void {
  authState.status = 'pending';
  authState.secrets = {};
  authState.expiresAt = null;
  authState.pendingRequestId = requestId;
  authState.pendingInviteUrl = inviteUrl;
}

export function dismissNotice(): void {
  authState.notice = null;
}

export function applySecretToTopic(topic: TopicItem): TopicItem {
  if (authState.status !== 'approved' || !topic.isPrivate) {
    return topic;
  }
  const secret = authState.secrets[topic.id];
  if (!secret) {
    return topic;
  }

  return {
    ...topic,
    isLocked: false,
    displayTitle: secret.displayTitle,
    titleSegments: secret.titleSegments,
    thumbnailUrl: secret.hasUnmaskedThumb ? `/api/media/${topic.id}.webp` : topic.thumbnailUrl,
    ...(secret.stakeholder ? { stakeholder: secret.stakeholder } : {}),
    ...(secret.link ? { link: secret.link } : {}),
    ...(secret.linkArchived ? { linkArchived: secret.linkArchived } : {}),
  };
}

export function getUnlockedBodyHtml(topicId: string, fallbackHtml: string): string {
  if (authState.status !== 'approved') {
    return fallbackHtml;
  }
  return authState.secrets[topicId]?.bodyHtml ?? fallbackHtml;
}

export function formatExpiresAtLabel(expiresAtMs: number | null): string | null {
  if (expiresAtMs === null) return null;
  const date = new Date(expiresAtMs);
  if (Number.isNaN(date.getTime())) return null;

  const formatter = new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(formatter.formatToParts(date).map((p) => [p.type, p.value]));
  const dateStr = `${parts.year}-${parts.month}-${parts.day}`;
  if (parts.hour === '23' && parts.minute === '59') {
    return `${dateStr} まで`;
  }
  return `${dateStr} ${parts.hour}:${parts.minute} JST まで`;
}
