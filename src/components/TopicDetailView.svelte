<script lang="ts">
  import { onMount } from 'svelte';
  import {
    applySecretToTopic,
    getUnlockedBodyHtml,
    initAuth,
  } from '../lib/auth-client.svelte';
  import type { TopicItem } from '../types/topic';
  import AuthRequestDialog from './AuthRequestDialog.svelte';

  interface Props {
    topic: TopicItem;
    bodyHtml: string;
  }

  let { topic, bodyHtml }: Props = $props();
  let authDialog = $state<ReturnType<typeof AuthRequestDialog> | null>(null);
  let heroImgEl = $state<HTMLImageElement | null>(null);
  let mounted = $state(false);

  onMount(() => {
    mounted = true;
    void initAuth();
  });

  const resolvedTopic = $derived(mounted ? applySecretToTopic(topic) : topic);
  const resolvedBodyHtml = $derived(
    mounted ? getUnlockedBodyHtml(topic.id, bodyHtml) : bodyHtml,
  );
  const expectedHeroSrc = $derived(resolvedTopic.thumbnailUrl ?? '/thumbs/no-image.webp');

  $effect(() => {
    if (heroImgEl && heroImgEl.getAttribute('src') !== expectedHeroSrc) {
      heroImgEl.setAttribute('src', expectedHeroSrc);
    }
  });

  $effect(() => {
    if (typeof document !== 'undefined' && mounted && topic.isPrivate) {
      document.title = `${resolvedTopic.displayTitle} | kairi.me`;
    }
  });
</script>

<article class="topic-detail">
  <div class="topic-detail__hero" class:topic-detail__hero--locked={resolvedTopic.isLocked}>
    <img
      bind:this={heroImgEl}
      src={expectedHeroSrc}
      alt=""
      width="800"
      height="450"
      fetchpriority="high"
    />
  </div>

  <header class="topic-detail__header">
    {#if resolvedTopic.isLocked}
      <div class="topic-detail__eyebrow">
        <span class="topic-detail__badge topic-detail__badge--locked">限定公開</span>
      </div>
    {:else if resolvedTopic.isPrivate}
      <div class="topic-detail__eyebrow">
        <span class="topic-detail__badge topic-detail__badge--unlocked">限定公開（閲覧承認済み）</span>
      </div>
    {/if}
    <h1 class="topic-detail__title">{resolvedTopic.displayTitle}</h1>
  </header>

  {#if resolvedTopic.isLocked}
    <section class="locked-gate" aria-labelledby="locked-gate-heading">
      <h2 id="locked-gate-heading" class="locked-gate__title">
        この制作実績の詳細は限定公開です
      </h2>
      <p class="locked-gate__desc">
        クライアント企業名・公開URL・実画像および制作解説は、閲覧承認を受けた方のみご覧いただけます。
      </p>
      <div>
        <button
          type="button"
          class="dads-button"
          onclick={() => authDialog?.open(resolvedTopic)}
        >
          閲覧を申請する
        </button>
      </div>
    </section>
  {/if}

  <section aria-labelledby="topic-meta-heading" class="topic-detail__meta-section">
    <h2 id="topic-meta-heading" class="visually-hidden">プロジェクト概要情報</h2>

    <dl class="meta-dl">
      {#if !resolvedTopic.isLocked && resolvedTopic.stakeholder}
        <div class="meta-dl__row">
          <dt>クライアント</dt>
          <dd>{resolvedTopic.stakeholder}</dd>
        </div>
      {/if}

      {#if resolvedTopic.belongs.length > 0}
        <div class="meta-dl__row">
          <dt>当時の所属</dt>
          <dd>
            {#each resolvedTopic.belongs as org, idx (org.id)}
              {#if idx > 0}<span> / </span>{/if}
              <a href={`/belongs/${org.slug}`}>{org.name}</a>
            {/each}
          </dd>
        </div>
      {/if}

      {#if resolvedTopic.roles.length > 0}
        <div class="meta-dl__row">
          <dt>担当領域</dt>
          <dd>
            <ul class="role-tags" role="list">
              {#each resolvedTopic.roles as role (role.id)}
                <li class="role-tags__item">{role.name}</li>
              {/each}
            </ul>
          </dd>
        </div>
      {/if}

      <div class="meta-dl__row">
        <dt>公開日・運用期間</dt>
        <dd>
          <time datetime={resolvedTopic.dateStart}>
            {resolvedTopic.dateStart}
            {#if resolvedTopic.dateEnd}
              <i aria-label="から">~</i>
              {resolvedTopic.dateEnd}
            {/if}
          </time>
        </dd>
      </div>

      {#if !resolvedTopic.isLocked && (resolvedTopic.link || resolvedTopic.linkArchived)}
        <div class="meta-dl__row">
          <dt>関連リンク</dt>
          <dd class="meta-dl__links">
            {#if resolvedTopic.link}
              <a
                class="dads-button"
                href={resolvedTopic.link}
                target="_blank"
                rel="noopener noreferrer"
              >
                公開サイトを開く
              </a>
            {/if}
            {#if resolvedTopic.linkArchived}
              <a
                class="dads-button dads-button--secondary"
                href={resolvedTopic.linkArchived}
                target="_blank"
                rel="noopener noreferrer"
              >
                アーカイブを見る
              </a>
            {/if}
          </dd>
        </div>
      {/if}
    </dl>
  </section>

  {#if !resolvedTopic.isLocked}
    {#if resolvedBodyHtml}
      <section class="topic-detail__body notion-prose" aria-label="制作詳細">
        {@html resolvedBodyHtml}
      </section>
    {:else if resolvedTopic.status === '更新予定'}
      <p class="topic-detail__pending-note">
        ※ 制作背景や取り組みの詳細テキストは順次追記予定です。
      </p>
    {/if}
  {/if}

  <AuthRequestDialog bind:this={authDialog} />
</article>

<style>
  .visually-hidden {
    position: absolute;
    clip-path: inset(50%);
    overflow: hidden;
    inline-size: 1px;
    block-size: 1px;
    margin: -1px;
    padding: 0;
    border: 0;
    white-space: nowrap;
  }

  .topic-detail {
    display: grid;
    gap: 2rem;
    max-inline-size: 48rem;
    margin-inline: auto;
  }

  .topic-detail__header {
    display: grid;
    gap: 0.625rem;
  }

  .topic-detail__eyebrow {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
  }

  .topic-detail__badge--locked,
  .topic-detail__badge--unlocked {
    display: inline-block;
    padding: 0.125rem 0.5rem;
    border-radius: var(--border-radius-4);
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-700);
  }

  .topic-detail__badge--locked {
    background-color: var(--color-neutral-solid-gray-800);
    color: var(--color-neutral-white);
  }

  .topic-detail__badge--unlocked {
    border: 1px solid var(--color-semantic-success-2);
    background-color: var(--color-primitive-green-50);
    color: var(--color-primitive-green-1000);
  }

  .topic-detail__title {
    margin: 0;
  }

  .topic-detail__hero {
    aspect-ratio: 16 / 9;
    border: 1px solid var(--color-neutral-solid-gray-200);
    border-radius: var(--border-radius-12);
    background-color: var(--color-neutral-solid-gray-100);
    overflow: clip;
  }

  .topic-detail__hero img {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }

  .topic-detail__hero--locked img {
    filter: grayscale(100%) contrast(0.92) brightness(0.96);
  }

  .locked-gate {
    display: grid;
    gap: 0.875rem;
    padding: 1.5rem;
    border: 1px solid var(--color-neutral-solid-gray-300);
    border-radius: var(--border-radius-12);
    background-color: var(--color-neutral-solid-gray-50);
  }

  .locked-gate__title {
    margin: 0;
    font-size: var(--font-size-20);
  }

  .locked-gate__desc {
    margin: 0;
    color: var(--color-neutral-solid-gray-700);
  }

  .meta-dl {
    display: grid;
    gap: 0;
    margin: 0;
    border-block-start: 1px solid var(--color-neutral-solid-gray-200);
  }

  .meta-dl__row {
    display: grid;
    gap: 0.375rem;
    padding-block: 1rem;
    border-block-end: 1px solid var(--color-neutral-solid-gray-200);
  }

  @media (min-width: 38em) {
    .meta-dl__row {
      grid-template-columns: 12rem 1fr;
      align-items: baseline;
      gap: 1.5rem;
    }
  }

  .meta-dl dt {
    color: var(--color-neutral-solid-gray-600);
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-700);
  }

  .meta-dl dd {
    margin: 0;
    color: var(--color-neutral-solid-gray-900);
  }

  .role-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .role-tags__item {
    padding: 0.125rem 0.5rem;
    border: 1px solid var(--color-neutral-solid-gray-200);
    border-radius: var(--border-radius-4);
    background-color: var(--color-neutral-solid-gray-50);
    color: var(--color-neutral-solid-gray-800);
    font-size: var(--font-size-14);
  }

  .meta-dl__links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .topic-detail__body {
    padding-block-start: 1rem;
  }

  .topic-detail__pending-note {
    margin: 0;
    color: var(--color-neutral-solid-gray-600);
    font-size: var(--font-size-14);
  }
</style>
