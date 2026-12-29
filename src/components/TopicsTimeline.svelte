<script lang="ts">
  import { onMount } from 'svelte';
  import { applySecretToTopic, initAuth } from '../lib/auth-client.svelte';
  import type { SkillTag, TopicItem } from '../types/topic';
  import AuthRequestDialog from './AuthRequestDialog.svelte';
  import TimelineEventItem from './TimelineEventItem.svelte';
  import TimelineWorkCard from './TimelineWorkCard.svelte';

  interface Props {
    topics: TopicItem[];
    availableRoles: SkillTag[];
  }

  let { topics, availableRoles }: Props = $props();

  // Astro の兄弟アイランド（AuthStatusBar）が先に認証完了しても、
  // ハイドレーション中は SSR と同じ DOM を維持して Svelte 5 の img[src] 更新スキップを防ぐ
  let mounted = $state(false);

  onMount(() => {
    mounted = true;
    void initAuth();
  });

  // 認証解除済みセッションでは非公開差分（実タイトル・実サムネイル等）をリアクティブに反映
  const resolvedTopics = $derived(
    mounted ? topics.map((topic) => applySecretToTopic(topic)) : topics,
  );

  // デフォルトでは「注目」（isFeatured === true）が有効
  let onlyFeatured = $state(true);
  let selectedRoleIds = $state<string[]>([]);

  let authDialog = $state<ReturnType<typeof AuthRequestDialog> | null>(null);

  function toggleRole(roleId: string): void {
    if (selectedRoleIds.includes(roleId)) {
      selectedRoleIds = selectedRoleIds.filter((id) => id !== roleId);
    } else {
      selectedRoleIds = [...selectedRoleIds, roleId];
    }
  }

  function resetRoles(): void {
    selectedRoleIds = [];
  }

  function handleRequestAuth(topic: TopicItem): void {
    authDialog?.open(topic);
  }

  const filteredTopics = $derived.by(() => {
    return resolvedTopics.filter((topic) => {
      if (onlyFeatured && !topic.isFeatured) {
        return false;
      }
      if (selectedRoleIds.length > 0) {
        const topicRoleIds = topic.roles.map((r) => r.id);
        const matchesAnySelectedRole = selectedRoleIds.some((id) =>
          topicRoleIds.includes(id),
        );
        if (!matchesAnySelectedRole) {
          return false;
        }
      }
      return true;
    });
  });

  // 年（YYYY）単位でグルーピングし時系列の見通しを高める
  const groupedByYear = $derived.by(() => {
    const groups: { year: string; items: TopicItem[] }[] = [];
    for (const item of filteredTopics) {
      const year = item.dateStart.slice(0, 4);
      const last = groups[groups.length - 1];
      if (last && last.year === year) {
        last.items.push(item);
      } else {
        groups.push({ year, items: [item] });
      }
    }
    return groups;
  });

  // 画面内で最初の Work カードだけ LCP 優先（fetchpriority="high"）にする
  const firstWorkId = $derived(
    filteredTopics.find((item) => item.type === 'Work')?.id ?? null,
  );
</script>

<div class="timeline-root">
  <search aria-label="Topics の絞り込み" class="filter-panel">
    <div class="filter-group" role="group" aria-labelledby="filter-display-label">
      <span id="filter-display-label" class="filter-group__label">表示</span>
      <div class="filter-group__controls">
        <button
          type="button"
          class="filter-chip"
          aria-pressed={onlyFeatured}
          onclick={() => (onlyFeatured = true)}
        >
          注目
        </button>
        <button
          type="button"
          class="filter-chip"
          aria-pressed={!onlyFeatured}
          onclick={() => (onlyFeatured = false)}
        >
          すべて
        </button>
      </div>
    </div>

    <div class="filter-group" role="group" aria-labelledby="filter-roles-label">
      <div class="filter-group__header">
        <span id="filter-roles-label" class="filter-group__label">担当領域</span>
      </div>
      <div class="filter-group__controls">
        {#each availableRoles as role (role.id)}
          <button
            type="button"
            class="filter-chip"
            aria-pressed={selectedRoleIds.includes(role.id)}
            onclick={() => toggleRole(role.id)}
          >
            {role.name}
          </button>
        {/each}
        <button
          type="button"
          class="filter-reset-btn"
          disabled={selectedRoleIds.length === 0}
          onclick={resetRoles}
        >
          リセット
        </button>
      </div>
    </div>
  </search>

  <p class="timeline-status" aria-live="polite">
    全 {topics.length} 件中 <strong>{filteredTopics.length}</strong> 件を表示中
  </p>

  {#if groupedByYear.length === 0}
    <p class="timeline-empty">条件に一致するトピックスはありません。</p>
  {:else}
    <div class="timeline-years">
      {#each groupedByYear as group (group.year)}
        <section class="year-section" aria-labelledby={`year-${group.year}`}>
          <h3 id={`year-${group.year}`} class="year-section__heading">
            {group.year}
          </h3>
          <ol class="year-section__list" role="list">
            {#each group.items as item (item.id)}
              <li class="year-section__item">
                {#if item.type === 'Event'}
                  <TimelineEventItem topic={item} onRequestAuth={handleRequestAuth} />
                {:else}
                  <TimelineWorkCard
                    topic={item}
                    prioritizeImage={item.id === firstWorkId}
                    onRequestAuth={handleRequestAuth}
                  />
                {/if}
              </li>
            {/each}
          </ol>
        </section>
      {/each}
    </div>
  {/if}

  <AuthRequestDialog bind:this={authDialog} />
</div>

<style>
  .timeline-root {
    display: grid;
    gap: 1.75rem;
  }

  .filter-panel {
    display: grid;
    gap: 1rem;
    padding: 1.25rem;
    border: 1px solid var(--color-border-subtle);
    border-radius: var(--radius-surface);
    background-color: var(--color-bg-subtle);
  }

  .filter-group {
    display: grid;
    gap: 0.5rem;
  }

  @media (min-width: 42em) {
    .filter-group {
      grid-template-columns: 6rem 1fr;
      align-items: baseline;
      gap: 1rem;
    }
  }

  .filter-group__label {
    color: var(--color-text-secondary);
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-bold);
  }

  .filter-group__controls {
    display: flex;
    flex-wrap: wrap;
    flex-wrap: balance;
    gap: 0.5rem;
  }

  .filter-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-block-size: 2.25rem;
    min-inline-size: 2.25rem;
    padding: 0.375rem 0.9375rem;
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-control);
    background-color: var(--color-bg-surface);
    color: var(--color-text-body);
    font: inherit;
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-medium);
    line-height: var(--line-height-130);
    box-shadow: var(--shadow-control);
    cursor: pointer;
    transition:
      background-color 0.14s ease,
      border-color 0.14s ease,
      color 0.14s ease,
      box-shadow 0.14s ease;
  }

  .filter-chip:hover {
    border-color: var(--color-accent-border);
    background-color: var(--color-accent-primary-subtle);
    color: var(--color-accent-primary);
  }

  .filter-chip[aria-pressed='true'] {
    border-color: var(--color-action-primary);
    background-color: var(--color-action-primary);
    color: var(--color-text-inverse);
    font-weight: var(--font-weight-bold);
  }

  .filter-chip[aria-pressed='true']:hover {
    border-color: var(--color-action-primary-hover);
    background-color: var(--color-action-primary-hover);
    color: var(--color-text-inverse);
  }

  .filter-reset-btn {
    display: inline-flex;
    align-items: center;
    min-block-size: 2.25rem;
    padding: 0.375rem 0.5rem;
    border: 0;
    background: transparent;
    color: var(--color-accent-primary);
    font: inherit;
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-medium);
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }

  .filter-reset-btn:hover:not(:disabled) {
    color: var(--color-accent-primary-hover);
    text-decoration-thickness: 0.125rem;
  }

  .filter-reset-btn:disabled {
    color: var(--color-text-disabled);
    text-decoration: none;
    cursor: default;
  }

  .timeline-status {
    margin: 0;
    color: var(--color-text-muted);
    font-size: var(--font-size-14);
  }

  .timeline-empty {
    padding: 2rem;
    border: 1px dashed var(--color-border-strong);
    border-radius: var(--radius-surface);
    color: var(--color-text-muted);
    text-align: center;
  }

  .timeline-years {
    display: grid;
    gap: 3rem;
  }

  .year-section {
    display: grid;
    gap: 1rem;
  }

  @media (min-width: 48em) {
    .year-section {
      grid-template-columns: 5.5rem 1fr;
      align-items: start;
      gap: 1.5rem;
    }
  }

  .year-section__heading {
    margin: 0;
    color: var(--color-text-primary);
    font-family: var(--font-family-display);
    font-variant-numeric: tabular-nums;
    font-size: var(--font-size-26);
    font-weight: var(--font-weight-medium);
    letter-spacing: var(--letter-spacing-display);
    line-height: var(--line-height-120);
  }

  @media (min-width: 48em) {
    .year-section__heading {
      position: sticky;
      inset-block-start: 1.5rem;
    }
  }

  .year-section__list {
    display: grid;
    gap: 1.125rem;
    list-style: none;
    margin: 0;
    padding: 0 0 0 1.25rem;
    border-inline-start: 1px solid var(--color-border-default);
  }

  .year-section__item {
    position: relative;
  }

  .year-section__item::before {
    content: '';
    position: absolute;
    inset-inline-start: calc(-1.25rem - 0.375rem - 0.5px);
    inset-block-start: 1.125rem;
    inline-size: 0.75rem;
    block-size: 0.75rem;
    border-radius: var(--radius-pill);
    background-color: var(--color-bg-canvas);
    border: 2px solid var(--color-accent-border);
  }

  @media (prefers-reduced-motion: reduce) {
    .filter-chip {
      transition: none;
    }
  }
</style>
