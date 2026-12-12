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
