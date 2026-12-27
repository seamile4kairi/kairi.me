import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import netlify from '@astrojs/netlify';

export default defineConfig({
  site: 'https://kairi.me',
  output: 'static',
  integrations: [svelte()],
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
