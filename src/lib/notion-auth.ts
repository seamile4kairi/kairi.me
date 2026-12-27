import { Client, isFullDatabase, isFullPage } from '@notionhq/client';
import { getPrivateTopicsMap } from './private-store';

const HEX32_PATTERN = /^[0-9a-f]{32}$/;

function getEnv(key: string): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const val = metaEnv?.[key] ?? process.env[key];
  if (!val) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return val;
}

export function normalizeNotionId(raw: string): string | null {
  const cleaned = raw.trim().replace(/-/g, '').toLowerCase();
  if (!HEX32_PATTERN.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function formatNotionUuid(hex32: string): string {
  return `${hex32.slice(0, 8)}-${hex32.slice(8, 12)}-${hex32.slice(12, 16)}-${hex32.slice(16, 20)}-${hex32.slice(20)}`;
}

let cachedNotionClient: Client | null = null;
function getNotionClient(): Client {
  if (!cachedNotionClient) {
    cachedNotionClient = new Client({ auth: getEnv('NOTION_TOKEN') });
  }
  return cachedNotionClient;
}

interface AuthDbMeta {
  databaseIdHex: string;
  dataSourceId: string;
  dataSourceIdHex: string;
  titlePropertyName: string;
  propertyTypes: Map<string, string>;
}

let cachedAuthDbMeta: AuthDbMeta | null = null;
let cachedAuthDbMetaAt = 0;
const AUTH_DB_META_TTL_MS = 10 * 60 * 1000;

async function getAuthDbMeta(): Promise<AuthDbMeta> {
  const now = Date.now();
  if (cachedAuthDbMeta && now - cachedAuthDbMetaAt < AUTH_DB_META_TTL_MS) {
    return cachedAuthDbMeta;
  }

  const notion = getNotionClient();
  const rawDbId = getEnv('NOTION_ACCESS_REQUESTS_DB_ID');
  const databaseIdHex = normalizeNotionId(rawDbId);
  if (!databaseIdHex) {
    throw new Error('Invalid NOTION_ACCESS_REQUESTS_DB_ID format');
  }

  const db = await notion.databases.retrieve({ database_id: rawDbId });
  if (!isFullDatabase(db) || db.data_sources.length === 0) {
    throw new Error('Could not resolve data_source_id for Auth DB');
  }

  const dataSourceId = db.data_sources[0].id;
  const dataSourceIdHex = normalizeNotionId(dataSourceId);
  if (!dataSourceIdHex) {
    throw new Error('Invalid resolved data_source_id for Auth DB');
  }

  const ds = await notion.dataSources.retrieve({ data_source_id: dataSourceId });
  const propertyTypes = new Map<string, string>();
  let titlePropertyName = 'Name';
  for (const [propName, propConfig] of Object.entries(ds.properties)) {
    propertyTypes.set(propName, propConfig.type);
    if (propConfig.type === 'title') {
      titlePropertyName = propName;
    }
  }

  cachedAuthDbMeta = {
    databaseIdHex,
    dataSourceId,
    dataSourceIdHex,
    titlePropertyName,
    propertyTypes,
  };
  cachedAuthDbMetaAt = now;
  return cachedAuthDbMeta;
}

/**
 * ExpiresAt（Notion date プロパティ）を評価する。
 * - 空欄: 無期限
 * - 時刻指定あり（例: 2026-12-31T18:00:00.000+09:00）: その指定時刻まで有効
 * - 日付のみ（例: 2026-12-31）: 当日 23:59:59.999 JST（+09:00）まで有効
 */
export function parseExpiresAt(startStr: string | null | undefined): {
  expiresAtMs: number | null;
  isExpired: boolean;
} {
  if (!startStr || !startStr.trim()) {
    return { expiresAtMs: null, isExpired: false };
  }

  const trimmed = startStr.trim();
  let parsedMs: number;
  if (trimmed.includes('T')) {
    parsedMs = Date.parse(trimmed);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    parsedMs = Date.parse(`${trimmed}T23:59:59.999+09:00`);
  } else {
    parsedMs = Date.parse(trimmed);
  }

  if (Number.isNaN(parsedMs)) {
    // 想定外の壊れた日付が入った場合は安全側に倒して期限切れ扱いとする
    return { expiresAtMs: 0, isExpired: true };
  }

  return {
    expiresAtMs: parsedMs,
    isExpired: Date.now() > parsedMs,
  };
}

export type AuthVerificationResult =
  | { state: 'approved'; authId: string; expiresAtMs: number | null }
  | { state: 'pending'; authId: string }
  | { state: 'expired'; authId: string }
  | { state: 'invalid' };

/**
 * Notion Auth DB のページ ID を検証する。
 * - 必須セキュリティガード: 親 DB（data_source_id / database_id）が間違いなく Auth DB であることを検証
 *   （公開中の Topics / Organizations ページ ID を ?key= に流用されても絶対に拒否する）
 * - in_trash は拒否
 * - Status === 'Approved' かつ ExpiresAt が有効期限内のみ承認とする
 */
export async function verifyAuthKey(rawKey: string): Promise<AuthVerificationResult> {
  const keyHex = normalizeNotionId(rawKey);
  if (!keyHex) {
    return { state: 'invalid' };
  }

  const notion = getNotionClient();
  const meta = await getAuthDbMeta();

  let page;
  try {
    page = await notion.pages.retrieve({ page_id: formatNotionUuid(keyHex) });
  } catch {
    return { state: 'invalid' };
  }

  if (!isFullPage(page)) {
    return { state: 'invalid' };
  }
  if (page.in_trash) {
    return { state: 'invalid' };
  }

  // 親 DB の厳格な一致検証
  const parent = page.parent;
  let parentMatchesAuthDb = false;
  if (parent.type === 'data_source_id') {
    const parentDsHex = normalizeNotionId(parent.data_source_id);
    const parentDbHex = parent.database_id ? normalizeNotionId(parent.database_id) : null;
    parentMatchesAuthDb =
      parentDsHex === meta.dataSourceIdHex &&
      (parentDbHex === null || parentDbHex === meta.databaseIdHex);
  } else if (parent.type === 'database_id') {
    parentMatchesAuthDb = normalizeNotionId(parent.database_id) === meta.databaseIdHex;
  }

  if (!parentMatchesAuthDb) {
    return { state: 'invalid' };
  }

  const statusProp = page.properties.Status;
  const statusName = statusProp?.type === 'status' ? statusProp.status?.name : null;

  if (statusName === 'Pending') {
    return { state: 'pending', authId: keyHex };
  }

  if (statusName !== 'Approved') {
    // Revoked 等は存在しない ID と同じ invalid 応答に統一（列挙防止）
    return { state: 'invalid' };
  }

  const expiresProp = page.properties.ExpiresAt;
  const expiresStart = expiresProp?.type === 'date' ? expiresProp.date?.start : null;
  const { expiresAtMs, isExpired } = parseExpiresAt(expiresStart);

  if (isExpired) {
    return { state: 'expired', authId: keyHex };
  }

  return {
    state: 'approved',
    authId: keyHex,
    expiresAtMs,
  };
}

export interface CreateAccessRequestResult {
  requestId: string;
  inviteUrl: string;
}

function buildNoteBlocks(note: string) {
  const lines = note
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return lines.map((line) => ({
    object: 'block' as const,
    type: 'paragraph' as const,
    paragraph: {
      rich_text: [{ type: 'text' as const, text: { content: line } }],
    },
  }));
}

/**
 * 一般訪問者からの閲覧申請を Notion Auth DB に Status: Pending で起票する。
 * - お名前・ご所属（name）→ タイトル列（Name）
 * - 備考・ご用件（note）→ Notion ページ本文ブロック（paragraph）
 * - isRequested → true
 * - RequestedTopic → 非公開 Topics ID とのホワイトリスト照合を通過した場合のみ relation で紐づけ
 * - PII（メールアドレス等）は受け取らない。
 */
export async function createAccessRequest(params: {
  name: string;
  note?: string;
  requestedTopicId?: string;
}): Promise<CreateAccessRequestResult> {
  const name = params.name.trim().slice(0, 100);
  if (!name) {
    throw new Error('Name is required');
  }

  const note = params.note?.trim().slice(0, 1000) ?? '';
  const notion = getNotionClient();
  const meta = await getAuthDbMeta();

  const properties: Record<string, unknown> = {
    [meta.titlePropertyName]: {
      title: [{ text: { content: name } }],
    },
    Status: {
      status: { name: 'Pending' },
    },
  };

  if (meta.propertyTypes.get('isRequested') === 'checkbox') {
    properties.isRequested = { checkbox: true };
  }

  if (params.requestedTopicId && meta.propertyTypes.get('RequestedTopic') === 'relation') {
    const normalizedTopicId = normalizeNotionId(params.requestedTopicId);
    if (normalizedTopicId) {
      // ホワイトリスト検証：実在する非公開 Topic ID のみリレーションに紐づける
      const privateMap = await getPrivateTopicsMap();
      if (Object.hasOwn(privateMap, normalizedTopicId)) {
        properties.RequestedTopic = {
          relation: [{ id: formatNotionUuid(normalizedTopicId) }],
        };
      }
    }
  }

  const children = note ? buildNoteBlocks(note) : undefined;

  const created = await notion.pages.create({
    parent: { data_source_id: meta.dataSourceId },
    properties: properties as Parameters<Client['pages']['create']>[0]['properties'],
    ...(children && children.length > 0 ? { children } : {}),
  });

  const requestId = normalizeNotionId(created.id);
  if (!requestId) {
    throw new Error('Unexpected Notion page ID format returned on create');
  }

  return {
    requestId,
    inviteUrl: `https://kairi.me/?key=${requestId}`,
  };
}
