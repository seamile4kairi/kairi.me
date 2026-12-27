import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import type { PrivateTopicSecret } from '../types/topic';

/**
 * 保護メディアファイル名の厳格な許可パターン。
 * - カバー画像: <32桁hex>.webp
 * - 本文内画像: block-<32桁hex>.webp
 * パストラバーサル（.. / スラッシュ / 不正拡張子）を完全に遮断する。
 */
const ALLOWED_MEDIA_FILE_PATTERN = /^(?:block-)?[0-9a-f]{32}\.webp$/;

function resolveCacheBaseDir(): string {
  const cwdCache = path.join(process.cwd(), '.cache');
  if (existsSync(cwdCache)) {
    return cwdCache;
  }
  // Netlify Functions の実行ディレクトリ構成の違いに備えたフォールバック探索
  const candidates = [
    path.resolve(process.cwd(), '..', '.cache'),
    path.resolve(process.cwd(), '..', '..', '.cache'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return cwdCache;
}

let cachedManifest: Record<string, PrivateTopicSecret> | null = null;
let cachedManifestMtimeMs = 0;

/**
 * サーバー側専用の非公開差分マニフェスト（.cache/private-topics.json）を読み出す。
 * 将来 Netlify Blobs や外部ストレージへ移行する場合も、このモジュールのみ差し替えれば API 側は無変更で済む。
 */
export async function getPrivateTopicsMap(): Promise<Record<string, PrivateTopicSecret>> {
  const manifestPath = path.join(resolveCacheBaseDir(), 'private-topics.json');
  if (!existsSync(manifestPath)) {
    return {};
  }

  try {
    const fileStat = await stat(manifestPath);
    if (cachedManifest && fileStat.mtimeMs === cachedManifestMtimeMs) {
      return cachedManifest;
    }
    const raw = await readFile(manifestPath, 'utf-8');
    const parsed = JSON.parse(raw) as Record<string, PrivateTopicSecret>;
    cachedManifest = parsed;
    cachedManifestMtimeMs = fileStat.mtimeMs;
    return parsed;
  } catch (err) {
    console.error('[private-store] Failed to load private-topics.json:', err);
    return {};
  }
}

/**
 * 認証済みユーザー向けに保護画像（.cache/private-thumbs/<fileName>）を読み出す。
 */
export async function getPrivateMediaFile(fileName: string): Promise<Buffer | null> {
  if (!ALLOWED_MEDIA_FILE_PATTERN.test(fileName)) {
    return null;
  }

  const thumbsDir = path.join(resolveCacheBaseDir(), 'private-thumbs');
  const resolvedPath = path.resolve(thumbsDir, fileName);
  // 念のため解決済みパスが thumbsDir 配下であることを二重チェック
  if (!resolvedPath.startsWith(thumbsDir + path.sep)) {
    return null;
  }

  if (!existsSync(resolvedPath)) {
    return null;
  }

  try {
    return await readFile(resolvedPath);
  } catch (err) {
    console.error(`[private-store] Failed to read media file ${fileName}:`, err);
    return null;
  }
}
