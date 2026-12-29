<script lang="ts">
  import type { TopicItem } from '../types/topic';

  interface Props {
    topic: TopicItem;
    prioritizeImage?: boolean;
    showBelongsLink?: boolean;
    onRequestAuth?: (topic: TopicItem) => void;
  }

  let {
    topic,
    prioritizeImage = false,
    showBelongsLink = true,
    onRequestAuth,
  }: Props = $props();

  let imgEl = $state<HTMLImageElement | null>(null);
  const expectedThumbSrc = $derived(topic.thumbnailUrl ?? '/thumbs/no-image.webp');

  // ハイドレーション直後の src 取りこぼしを確実に防止する同期ガード
  $effect(() => {
    if (imgEl && imgEl.getAttribute('src') !== expectedThumbSrc) {
      imgEl.setAttribute('src', expectedThumbSrc);
    }
  });
</script>

<article class="work-card" class:work-card--locked={topic.isLocked}>
  <div class="work-card__thumb-wrap">
    <img
      bind:this={imgEl}
      class="work-card__thumb"
      src={expectedThumbSrc}
      alt=""
      width="800"
      height="450"
      fetchpriority={prioritizeImage ? 'high' : undefined}
      loading={prioritizeImage ? undefined : 'lazy'}
    />
    {#if topic.isLocked}
      <span class="work-card__lock-pill" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path
            fill="currentColor"
            d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-7-2a2 2 0 1 1 4 0v2h-4V7Z"
          />
        </svg>
        限定公開
      </span>
    {/if}
  </div>

  <div class="work-card__content">
    <div class="work-card__meta">
      <time datetime={topic.dateStart}>
        {topic.dateStart}
        {#if topic.dateEnd}
          <i aria-label="から">~</i>
          {topic.dateEnd}
        {/if}
      </time>
      {#if topic.belongs.length > 0 && showBelongsLink}
        <span class="work-card__org">
          {#each topic.belongs as org, idx (org.id)}
            {#if idx > 0}<span> / </span>{/if}
            {org.name}
          {/each}
        </span>
      {/if}
    </div>

    <h3 class="work-card__title">
      {#if topic.isLocked}
        <button
          type="button"
          class="work-card__stretch-action work-card__button-link"
          onclick={() => onRequestAuth?.(topic)}
          aria-label={`${topic.displayTitle}（限定公開・クリックして閲覧を申請）`}
        >
          {topic.displayTitle}
        </button>
      {:else}
        <a class="work-card__stretch-action" href={`/topic/${topic.id}`}>
          {topic.displayTitle}
        </a>
      {/if}
    </h3>

    {#if topic.roles.length > 0}
      <ul class="work-card__roles" role="list" aria-label="担当領域">
        {#each topic.roles as role (role.id)}
          <li class="work-card__role-tag">{role.name}</li>
        {/each}
      </ul>
    {/if}
  </div>
</article>

<style>
  .work-card {
    position: relative;
    display: grid;
    grid-template-columns: 1fr;
    border: 1px solid var(--color-border-default);
    border-radius: var(--radius-surface);
    background-color: var(--color-bg-surface);
    box-shadow: var(--shadow-card);
    overflow: clip;
    transition:
      border-color 0.16s ease,
      box-shadow 0.16s ease,
      transform 0.16s ease;
  }

  @media (min-width: 42em) {
    .work-card {
      grid-template-columns: 16rem 1fr;
    }
  }

  .work-card:hover {
    border-color: var(--color-accent-border);
    box-shadow: var(--shadow-card-hover);
    transform: translateY(-1px);
  }

  .work-card__thumb-wrap {
    position: relative;
    aspect-ratio: 16 / 9;
    overflow: clip;
    background-color: var(--color-bg-muted);
    border-block-end: 1px solid var(--color-border-subtle);
  }

  @media (min-width: 42em) {
    .work-card__thumb-wrap {
      aspect-ratio: auto;
      min-block-size: 9rem;
      border-block-end: 0;
      border-inline-end: 1px solid var(--color-border-subtle);
      block-size: 100%;
    }
  }

  .work-card__thumb {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }

  @media (min-width: 42em) {
    .work-card__thumb {
      position: absolute;
      inset: 0;
    }
  }

  /* 通常時はモノクロ化してブランドカラーの連想も抑え、ホバー／フォーカス時のみ抽象グラデーションの色味を淡く覗かせる */
  .work-card--locked .work-card__thumb {
    filter: grayscale(100%) contrast(0.92) brightness(0.96);
    transition: filter 0.3s ease;
  }

  .work-card--locked:hover .work-card__thumb,
  .work-card--locked:focus-within .work-card__thumb {
    filter: grayscale(20%) contrast(0.96) brightness(1);
  }

  @media (prefers-reduced-motion: reduce) {
    .work-card,
    .work-card--locked .work-card__thumb {
      transition: none;
    }

    .work-card:hover {
      transform: none;
    }
  }

  .work-card__lock-pill {
    position: absolute;
    inset-block-end: 0.625rem;
    inset-inline-start: 0.625rem;
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.25rem 0.625rem;
    border-radius: var(--radius-xs);
    background-color: var(--color-bg-pill-overlay);
    color: var(--color-text-inverse);
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-bold);
    line-height: var(--line-height-130);
  }

  .work-card__content {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
    padding: 1.125rem 1.375rem;
    min-inline-size: 0;
  }

  .work-card__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.375rem 0.75rem;
    color: var(--color-text-muted);
    font-size: var(--font-size-14);
  }

  .work-card__title {
    margin: 0;
    font-size: var(--font-size-18);
    font-weight: var(--font-weight-bold);
    line-height: var(--line-height-150);
  }

  /* Stretched link パターン：カード全体をクリック領域にしつつセマンティックな button / a を維持 */
  .work-card__stretch-action {
    color: var(--color-text-primary);
    text-decoration: none;
    transition: color 0.14s ease;
  }

  .work-card__stretch-action:visited {
    color: var(--color-text-primary);
  }

  .work-card__stretch-action::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
  }

  .work-card:hover .work-card__stretch-action,
  .work-card__stretch-action:hover {
    color: var(--color-accent-primary);
    text-decoration: underline;
  }

  .work-card__button-link {
    padding: 0;
    border: 0;
    background: transparent;
    font: inherit;
    font-weight: var(--font-weight-bold);
    text-align: start;
    cursor: pointer;
  }

  .work-card__roles {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
    list-style: none;
    margin: auto 0 0;
    padding: 0.25rem 0 0;
  }

  .work-card__role-tag {
    padding: 0.125rem 0.5rem;
    border: 1px solid var(--color-border-subtle);
    border-radius: var(--radius-xs);
    background-color: var(--color-bg-subtle);
    color: var(--color-text-secondary);
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-medium);
    line-height: var(--line-height-140);
  }
</style>
