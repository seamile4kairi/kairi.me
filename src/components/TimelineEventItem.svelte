<script lang="ts">
  import type { TopicItem } from '../types/topic';

  interface Props {
    topic: TopicItem;
    onRequestAuth?: (topic: TopicItem) => void;
  }

  let { topic, onRequestAuth }: Props = $props();

  const primaryBelongs = $derived(topic.belongs[0] ?? null);
</script>

<div
  class="event-item"
  class:event-item--interactive={topic.isLocked || primaryBelongs !== null}
>
  <span class="event-item__icon" aria-hidden="true">
    {#if topic.icon?.type === 'emoji'}
      <span class="event-item__emoji">{topic.icon.value}</span>
    {:else if topic.icon?.type === 'image'}
      <img
        src={topic.icon.url}
        alt=""
        width="20"
        height="20"
        loading="lazy"
      />
    {:else}
      <span class="event-item__dot"></span>
    {/if}
  </span>

  <div class="event-item__body">
    <time class="event-item__date" datetime={topic.dateStart}>
      {topic.dateStart}
    </time>

    {#if topic.isLocked}
      <button
        type="button"
        class="event-item__locked-trigger"
        onclick={() => onRequestAuth?.(topic)}
      >
        <span class="event-item__lock-badge">限定公開</span>
        <span>{topic.displayTitle}</span>
      </button>
    {:else if primaryBelongs}
      <p class="event-item__title">
        <a
          class="event-item__stretch-link"
          href={`/belongs/${primaryBelongs.slug}`}
        >
          {topic.displayTitle}
        </a>
      </p>
    {:else}
      <p class="event-item__title">
        {topic.displayTitle}
      </p>
    {/if}
  </div>
</div>

<style>
  .event-item {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 0.75rem 1rem;
    border-radius: var(--radius-surface);
    background-color: var(--color-bg-subtle);
    border: 1px solid var(--color-border-subtle);
    transition:
      border-color 0.16s ease,
      background-color 0.16s ease,
      box-shadow 0.16s ease,
      transform 0.16s ease;
  }

  .event-item--interactive {
    background-color: var(--color-bg-surface);
    border-color: var(--color-border-default);
    box-shadow: var(--shadow-card);
  }

  .event-item--interactive:hover {
    border-color: var(--color-accent-border);
    box-shadow: var(--shadow-card-hover);
    transform: translateY(-1px);
  }

  .event-item__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 1.75rem;
    block-size: 1.75rem;
    border-radius: var(--radius-pill);
    background-color: var(--color-bg-surface);
    border: 1px solid var(--color-border-default);
  }

  .event-item__icon img {
    display: block;
    inline-size: 1.125rem;
    block-size: 1.125rem;
  }

  .event-item__emoji {
    font-size: var(--font-size-16);
    line-height: 1;
  }

  .event-item__dot {
    inline-size: 0.5rem;
    block-size: 0.5rem;
    border-radius: var(--radius-pill);
    background-color: var(--color-text-muted);
  }

  .event-item__body {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.375rem 0.875rem;
    min-inline-size: 0;
  }

  .event-item__date {
    color: var(--color-text-muted);
    font-size: var(--font-size-14);
    line-height: var(--line-height-150);
  }

  .event-item__title {
    margin: 0;
    color: var(--color-text-primary);
    font-size: var(--font-size-16);
    font-weight: var(--font-weight-medium);
    line-height: var(--line-height-150);
  }

  .event-item--interactive .event-item__title {
    font-weight: var(--font-weight-bold);
  }

  .event-item__stretch-link {
    color: inherit;
    text-decoration: none;
    transition: color 0.14s ease;
  }

  .event-item__stretch-link:visited {
    color: inherit;
  }

  .event-item__stretch-link::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: var(--radius-surface);
  }

  .event-item--interactive:hover .event-item__stretch-link,
  .event-item__stretch-link:hover {
    color: var(--color-accent-primary);
    text-decoration: underline;
  }

  .event-item__locked-trigger {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--color-text-primary);
    font: inherit;
    font-weight: var(--font-weight-bold);
    text-align: start;
    cursor: pointer;
    transition: color 0.14s ease;
  }

  .event-item__locked-trigger::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: var(--radius-surface);
  }

  .event-item--interactive:hover .event-item__locked-trigger {
    color: var(--color-accent-primary);
  }

  .event-item__lock-badge {
    display: inline-block;
    padding: 0.125rem 0.5rem;
    border-radius: var(--radius-xs);
    background-color: var(--color-bg-badge-dark);
    color: var(--color-text-inverse);
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-bold);
  }

  @media (prefers-reduced-motion: reduce) {
    .event-item,
    .event-item__stretch-link,
    .event-item__locked-trigger {
      transition: none;
    }

    .event-item--interactive:hover {
      transform: none;
    }
  }
</style>
