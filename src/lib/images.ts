import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import type { TopicIcon } from '../types/topic';

const ROOT_DIR = process.cwd();
const RAW_CACHE_DIR = path.join(ROOT_DIR, '.cache', 'notion-media');
const PRIVATE_THUMBS_DIR = path.join(ROOT_DIR, '.cache', 'private-thumbs');
const PUBLIC_THUMBS_DIR = path.join(ROOT_DIR, 'public', 'thumbs');
const PUBLIC_ICONS_DIR = path.join(ROOT_DIR, 'public', 'icons');
const FALLBACK_SVG_PATH = path.join(ROOT_DIR, 'src', 'assets', 'no-image.svg');
const FALLBACK_PNG_PATH = path.join(ROOT_DIR, 'src', 'assets', 'no-image.png');

const THUMB_WIDTH = 800;
const THUMB_HEIGHT = 450;

let dirsInitialized = false;

async function ensureDirs(): Promise<void> {
  if (dirsInitialized) return;
  await Promise.all([
    mkdir(RAW_CACHE_DIR, { recursive: true }),
    mkdir(PRIVATE_THUMBS_DIR, { recursive: true }),
    mkdir(PUBLIC_THUMBS_DIR, { recursive: true }),
    mkdir(PUBLIC_ICONS_DIR, { recursive: true }),
  ]);
  dirsInitialized = true;
}

function getStableCacheKey(url: string): string {
  // Notion の署名付き S3 URL はクエリパラメータが毎回変わるため、origin + pathname でキャッシュキーを作る
  try {
    const parsed = new URL(url);
    const stablePart = parsed.hostname.includes('amazonaws.com')
      ? `${parsed.origin}${parsed.pathname}`
      : url;
    return createHash('sha256').update(stablePart).digest('hex').slice(0, 24);
  } catch {
    return createHash('sha256').update(url).digest('hex').slice(0, 24);
  }
}

async function fetchBufferWithCache(url: string): Promise<Buffer | null> {
  await ensureDirs();
  const key = getStableCacheKey(url);
  const cachePath = path.join(RAW_CACHE_DIR, key);

  if (existsSync(cachePath)) {
    return readFile(cachePath);
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
        'User-Agent': 'Mozilla/5.0 (compatible; kairi.me-builder/1.0)',
      },
    });
    clearTimeout(timer);

    if (!res.ok) {
      console.warn(`[images] Failed to fetch ${url}: HTTP ${res.status}`);
      return null;
    }

    const contentType = res.headers.get('content-type') ?? '';
    if (contentType && !contentType.startsWith('image/') && !contentType.includes('octet-stream')) {
      console.warn(`[images] Skipped non-image response (${contentType}) from ${url}`);
      return null;
    }

    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    await writeFile(cachePath, buf);
    return buf;
  } catch (err) {
    console.warn(`[images] Error fetching image (${url}):`, err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Work カード共通の NO IMAGE フォールバック画像（/thumbs/no-image.webp）を生成する。
 * 後から Figma で書き出した src/assets/no-image.png を置けばそちらが優先される。
 */
export async function ensureFallbackWorkThumbnail(): Promise<string> {
  await ensureDirs();
  const outPath = path.join(PUBLIC_THUMBS_DIR, 'no-image.webp');
  const sourcePath = existsSync(FALLBACK_PNG_PATH) ? FALLBACK_PNG_PATH : FALLBACK_SVG_PATH;

  const input = await readFile(sourcePath);
  await sharp(input)
    .resize(THUMB_WIDTH, THUMB_HEIGHT, { fit: 'cover' })
    .webp({ quality: 82 })
    .toFile(outPath);

  return '/thumbs/no-image.webp';
}

/**
 * Work アイテムのサムネイル画像を生成する。
 * - isPrivate === false: 通常の WebP 最適化画像を public/thumbs/<id>.webp に出力
 * - isPrivate === true:
 *   1. 文字・ロゴが判読不能なレベルまで一度極小縮小したうえで強ブラーをかけた
 *      public/thumbs/<id>-masked.webp を公開用に出力（先方URL・元画像は公開領域に出さない）
 *   2. 認証解除後に配信するための実画像を .cache/private-thumbs/<id>.webp に保存
 */
export async function processWorkThumbnail(params: {
  topicId: string;
  coverUrl: string | null;
  isPrivate: boolean;
  fallbackUrl: string;
}): Promise<{ publicThumbUrl: string; hasUnmaskedPrivateThumb: boolean }> {
  const { topicId, coverUrl, isPrivate, fallbackUrl } = params;
  if (!coverUrl) {
    return { publicThumbUrl: fallbackUrl, hasUnmaskedPrivateThumb: false };
  }

  await ensureDirs();

  if (!isPrivate) {
    const outPath = path.join(PUBLIC_THUMBS_DIR, `${topicId}.webp`);
    if (existsSync(outPath)) {
      return { publicThumbUrl: `/thumbs/${topicId}.webp`, hasUnmaskedPrivateThumb: false };
    }
    const raw = await fetchBufferWithCache(coverUrl);
    if (!raw) {
      return { publicThumbUrl: fallbackUrl, hasUnmaskedPrivateThumb: false };
    }
    try {
      await sharp(raw)
        .resize(THUMB_WIDTH, THUMB_HEIGHT, { fit: 'cover' })
        .webp({ quality: 80 })
        .toFile(outPath);
      return { publicThumbUrl: `/thumbs/${topicId}.webp`, hasUnmaskedPrivateThumb: false };
    } catch (err) {
      console.warn(`[images] sharp failed on topic ${topicId}:`, err instanceof Error ? err.message : err);
      return { publicThumbUrl: fallbackUrl, hasUnmaskedPrivateThumb: false };
    }
  }

  // 非公開案件：マスク画像（公開用）＋ 実画像（保護キャッシュ用）
  const maskedOutPath = path.join(PUBLIC_THUMBS_DIR, `${topicId}-masked.webp`);
  const privateOutPath = path.join(PRIVATE_THUMBS_DIR, `${topicId}.webp`);

  if (existsSync(maskedOutPath) && existsSync(privateOutPath)) {
    return {
      publicThumbUrl: `/thumbs/${topicId}-masked.webp`,
      hasUnmaskedPrivateThumb: true,
    };
  }

  const raw = await fetchBufferWithCache(coverUrl);
  if (!raw) {
    return { publicThumbUrl: fallbackUrl, hasUnmaskedPrivateThumb: false };
  }

  try {
    // 1. 保護領域にアンロック後の実画像を生成
    await sharp(raw)
      .resize(THUMB_WIDTH, THUMB_HEIGHT, { fit: 'cover' })
      .webp({ quality: 80 })
      .toFile(privateOutPath);

    // 2. 40x23px への縮小＋中程度のブラー（blur 14）で陰影・構図のニュアンスを残しつつ文字・ロゴを秘匿
    const tinyBuf = await sharp(raw)
      .resize(40, 23, { fit: 'cover' })
      .toBuffer();

    await sharp(tinyBuf)
      .resize(THUMB_WIDTH, THUMB_HEIGHT, { fit: 'cover', kernel: sharp.kernel.cubic })
      .blur(14)
      .webp({ quality: 78 })
      .toFile(maskedOutPath);

    return {
      publicThumbUrl: `/thumbs/${topicId}-masked.webp`,
      hasUnmaskedPrivateThumb: true,
    };
  } catch (err) {
    console.warn(`[images] sharp mask failed on private topic ${topicId}:`, err instanceof Error ? err.message : err);
    return { publicThumbUrl: fallbackUrl, hasUnmaskedPrivateThumb: false };
  }
}

/**
 * Notion 本文内の画像ブロックをローカル WebP へ変換する。
 * - isPrivate === false: public/thumbs/block-<blockId>.webp に保存し URL を返す（S3署名期限切れ防止）
 * - isPrivate === true: .cache/private-thumbs/block-<blockId>.webp に保護保存し、Step 4 の認証付き配信パスを返す
 */
export async function processContentImage(params: {
  blockId: string;
  imageUrl: string;
  isPrivate: boolean;
}): Promise<{ url: string; width: number; height: number } | null> {
  const { blockId, imageUrl, isPrivate } = params;
  await ensureDirs();

  const fileName = `block-${blockId}.webp`;
  const outPath = isPrivate
    ? path.join(PRIVATE_THUMBS_DIR, fileName)
    : path.join(PUBLIC_THUMBS_DIR, fileName);
  const publicOrProtectedUrl = isPrivate
    ? `/api/media/${fileName}`
    : `/thumbs/${fileName}`;

  if (existsSync(outPath)) {
    try {
      const meta = await sharp(outPath).metadata();
      return {
        url: publicOrProtectedUrl,
        width: meta.width ?? 1200,
        height: meta.height ?? 675,
      };
    } catch {
      // 再生成へフォールスルー
    }
  }

  const raw = await fetchBufferWithCache(imageUrl);
  if (!raw) return null;

  try {
    const info = await sharp(raw)
      .resize({ width: 1200, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(outPath);

    return {
      url: publicOrProtectedUrl,
      width: info.width,
      height: info.height,
    };
  } catch (err) {
    console.warn(`[images] Failed to optimize block image ${blockId}:`, err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Notion ページアイコン（絵文字 / Notion 標準アイコン / 画像URL）をローカル配信可能な形に正規化する。
 */
export async function processPageIcon(params: {
  topicId: string;
  rawIcon: unknown;
  isPrivate: boolean;
}): Promise<TopicIcon | null> {
  const { topicId, rawIcon, isPrivate } = params;
  if (!rawIcon || typeof rawIcon !== 'object') return null;

  const iconObj = rawIcon as Record<string, unknown>;

  if (iconObj.type === 'emoji' && typeof iconObj.emoji === 'string') {
    return { type: 'emoji', value: iconObj.emoji };
  }

  // Notion 標準アイコン（例: { type: 'icon', icon: { name: 'briefcase', color: 'gray' } }）
  if (iconObj.type === 'icon' && iconObj.icon && typeof iconObj.icon === 'object') {
    const meta = iconObj.icon as { name?: string; color?: string };
    if (meta.name) {
      const color = meta.color ?? 'gray';
      const fileName = `notion-${meta.name}-${color}.svg`;
      const outPath = path.join(PUBLIC_ICONS_DIR, fileName);
      if (!existsSync(outPath)) {
        const svgBuf = await fetchBufferWithCache(
          `https://www.notion.so/icons/${meta.name}_${color}.svg`,
        );
        if (svgBuf) {
          await writeFile(outPath, svgBuf);
        } else {
          return null;
        }
      }
      return { type: 'image', url: `/icons/${fileName}` };
    }
  }

  // 非公開アイテムに外部企業ロゴ等がカスタムアイコンとして設定されている場合は露出を防ぐ
  if (isPrivate) {
    return null;
  }

  let remoteUrl: string | null = null;
  if (iconObj.type === 'external' && iconObj.external && typeof iconObj.external === 'object') {
    remoteUrl = (iconObj.external as { url?: string }).url ?? null;
  } else if (iconObj.type === 'file' && iconObj.file && typeof iconObj.file === 'object') {
    remoteUrl = (iconObj.file as { url?: string }).url ?? null;
  }

  if (!remoteUrl) return null;

  await ensureDirs();
  // Notion の /icons/*.svg が external URL として返るケースにも対応
  if (remoteUrl.endsWith('.svg')) {
    const svgName = `icon-${topicId}.svg`;
    const svgOut = path.join(PUBLIC_ICONS_DIR, svgName);
    if (!existsSync(svgOut)) {
      const buf = await fetchBufferWithCache(remoteUrl);
      if (!buf) return null;
      await writeFile(svgOut, buf);
    }
    return { type: 'image', url: `/icons/${svgName}` };
  }

  const webpName = `icon-${topicId}.webp`;
  const webpOut = path.join(PUBLIC_ICONS_DIR, webpName);
  if (!existsSync(webpOut)) {
    const buf = await fetchBufferWithCache(remoteUrl);
    if (!buf) return null;
    try {
      await sharp(buf).resize(64, 64, { fit: 'contain' }).webp({ quality: 85 }).toFile(webpOut);
    } catch {
      return null;
    }
  }
  return { type: 'image', url: `/icons/${webpName}` };
}
