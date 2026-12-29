import { existsSync } from 'node:fs';
import { cp } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import netlify from '@astrojs/netlify';

/**
 * 静的ページ生成中に public/thumbs・public/icons へ書き出される WebP / SVG を、
 * ビルド完了後に dist/ へ同期する（Netlify 等のクリーンビルド環境での 404 防止）。
 */
function syncGeneratedPublicMedia() {
  return {
    name: 'sync-generated-public-media',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const outDir = fileURLToPath(dir);
        for (const subDir of ['thumbs', 'icons']) {
          const src = path.resolve(process.cwd(), 'public', subDir);
          if (!existsSync(src)) continue;
          const dest = path.join(outDir, subDir);
          await cp(src, dest, { recursive: true, force: true });
          logger.info(`Synced public/${subDir} -> ${path.relative(process.cwd(), dest)}`);
        }
      },
    },
  };
}

export default defineConfig({
  site: 'https://kairi.me',
  output: 'static',
  integrations: [svelte(), syncGeneratedPublicMedia()],
  adapter: netlify({
    // ビルド時に sharp でローカル静的画像を .webp へ変換・圧縮するため Image CDN 委譲を無効化
    imageCDN: false,
    // 保護データ（非公開マニフェスト・保護画像）を SSR Function バンドルへ同梱（公開 dist/ には出力しない）
    includeFiles: ['./.cache/private-topics.json', './.cache/private-thumbs/**'],
    // ビルド時専用の生画像ダウンロードキャッシュは SSR Function に含めない
    excludeFiles: ['./.cache/notion-media/**'],
    devFeatures: {
      environmentVariables: false,
      images: false,
      edgeFunctions: false,
    },
  }),
  image: {
    service: {
      entrypoint: 'astro/assets/services/sharp',
    },
  },
});
