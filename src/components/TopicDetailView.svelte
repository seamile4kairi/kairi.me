<script lang="ts">
  import type { TopicItem } from '../types/topic';
  import AuthRequestDialog from './AuthRequestDialog.svelte';

  interface Props {
    topic: TopicItem;
    bodyHtml: string;
  }

  let { topic, bodyHtml }: Props = $props();
  let authDialog = $state<ReturnType<typeof AuthRequestDialog> | null>(null);
</script>

<article class="topic-detail">
  <div class="topic-detail__hero" class:topic-detail__hero--locked={topic.isLocked}>
    <img
      src={topic.thumbnailUrl ?? '/thumbs/no-image.webp'}
      alt=""
      width="800"
      height="450"
      fetchpriority="high"
    />
  </div>

  <header class="topic-detail__header">
    {#if topic.isLocked}
      <div class="topic-detail__eyebrow">
        <span class="topic-detail__badge topic-detail__badge--locked">限定公開</span>
      </div>
    {/if}
    <h1 class="topic-detail__title">{topic.displayTitle}</h1>
  </header>

  {#if topic.isLocked}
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
          onclick={() => authDialog?.open(topic)}
        >
          閲覧を申請する
        </button>
      </div>
    </section>
  {/if}

  <section aria-labelledby="topic-meta-heading" class="topic-detail__meta-section">
    <h2 id="topic-meta-heading" class="visually-hidden">プロジェクト概要情報</h2>

    <dl class="meta-dl">
      {#if !topic.isLocked && topic.stakeholder}
        <div class="meta-dl__row">
          <dt>クライアント</dt>
          <dd>{topic.stakeholder}</dd>
        </div>
      {/if}

      {#if topic.belongs.length > 0}
        <div class="meta-dl__row">
          <dt>当時の所属</dt>
          <dd>
            {#each topic.belongs as org, idx (org.id)}
              {#if idx > 0}<span> / </span>{/if}
              <a href={`/belongs/${org.slug}`}>{org.name}</a>
            {/each}
          </dd>
        </div>
      {/if}

      {#if topic.roles.length > 0}
        <div class="meta-dl__row">
          <dt>担当領域</dt>
          <dd>
            <ul class="role-tags" role="list">
              {#each topic.roles as role (role.id)}
                <li class="role-tags__item">{role.name}</li>
              {/each}
            </ul>
          </dd>
        </div>
      {/if}

      <div class="meta-dl__row">
        <dt>公開日・運用期間</dt>
        <dd>
          <time datetime={topic.dateStart}>
            {topic.dateStart}
            {#if topic.dateEnd}
              <i aria-label="から">~</i>
              {topic.dateEnd}
            {/if}
          </time>
        </dd>
      </div>

      {#if !topic.isLocked && (topic.link || topic.linkArchived)}
        <div class="meta-dl__row">
          <dt>関連リンク</dt>
          <dd class="meta-dl__links">
            {#if topic.link}
              <a
                class="dads-button"
                href={topic.link}
                target="_blank"
                rel="noopener noreferrer"
              >
                公開サイトを開く
              </a>
            {/if}
            {#if topic.linkArchived}
              <a
                class="dads-button dads-button--secondary"
                href={topic.linkArchived}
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

  {#if !topic.isLocked}
    {#if bodyHtml}
      <section class="topic-detail__body notion-prose" aria-label="制作詳細">
        {@html bodyHtml}
      </section>
    {:else if topic.status === '更新予定'}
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

  .topic-detail__badge--locked {
    display: inline-block;
    padding: 0.125rem 0.5rem;
    border-radius: var(--border-radius-4);
    background-color: var(--color-neutral-solid-gray-800);
    color: var(--color-neutral-white);
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-700);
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
