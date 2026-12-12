<script lang="ts">
  import type { SkillTag, TopicItem } from '../types/topic';
  import TimelineEventItem from './TimelineEventItem.svelte';
  import TimelineWorkCard from './TimelineWorkCard.svelte';

  interface Props {
    topics: TopicItem[];
    availableRoles: SkillTag[];
  }

  let { topics, availableRoles }: Props = $props();

  // デフォルトでは「注目」（isFeatured === true）が有効
  let onlyFeatured = $state(true);
  let selectedRoleIds = $state<string[]>([]);

  // Step 4 で本格的な申請フォームに拡張するネイティブ <dialog> の参照
  let authDialogEl = $state<HTMLDialogElement | null>(null);
  let pendingAuthTopic = $state<TopicItem | null>(null);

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
    pendingAuthTopic = topic;
    authDialogEl?.showModal();
  }

  const filteredTopics = $derived.by(() => {
    return topics.filter((topic) => {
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

  <dialog
    bind:this={authDialogEl}
    class="auth-dialog"
    aria-labelledby="auth-dialog-title"
    closedby="any"
  >
    <form method="dialog" class="auth-dialog__inner">
      <h2 id="auth-dialog-title" class="auth-dialog__title">限定公開トピックスの閲覧申請</h2>
      {#if pendingAuthTopic}
        <p class="auth-dialog__target">
          対象: <strong>{pendingAuthTopic.displayTitle}</strong>
        </p>
      {/if}
      <p class="auth-dialog__desc">
        この制作実績のクライアント名・詳細・実画像は限定公開です。Step 4 でここに Notion 連動の閲覧申請フォーム（承認後に全件アンロック）を接続します。
      </p>
      <div class="auth-dialog__actions">
        <button type="submit" value="close" class="dads-button dads-button--secondary">
          閉じる
        </button>
      </div>
    </form>
  </dialog>
</div>

<style>
  .timeline-root {
    display: grid;
    gap: 1.5rem;
  }

  .filter-panel {
    display: grid;
    gap: 1rem;
    padding: 1.25rem;
    border: 1px solid var(--color-neutral-solid-gray-200);
    border-radius: var(--border-radius-12);
    background-color: var(--color-neutral-solid-gray-50);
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
    color: var(--color-neutral-solid-gray-700);
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-700);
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
    padding: 0.375rem 0.875rem;
    border: 1px solid var(--color-neutral-solid-gray-300);
    border-radius: var(--border-radius-full);
    background-color: var(--color-neutral-white);
    color: var(--color-neutral-solid-gray-800);
    font: inherit;
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-700);
    line-height: var(--line-height-130);
    cursor: pointer;
    transition: background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease;
  }

  .filter-chip:hover {
    border-color: var(--color-key-900);
    background-color: var(--color-key-50);
  }

  .filter-chip[aria-pressed='true'] {
    border-color: var(--color-key-900);
    background-color: var(--color-key-900);
    color: var(--color-neutral-white);
  }

  .filter-reset-btn {
    display: inline-flex;
    align-items: center;
    min-block-size: 2.25rem;
    padding: 0.375rem 0.5rem;
    border: 0;
    background: transparent;
    color: var(--color-key-900);
    font: inherit;
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-700);
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }

  .filter-reset-btn:hover:not(:disabled) {
    color: var(--color-key-1000);
    text-decoration-thickness: 0.125rem;
  }

  .filter-reset-btn:disabled {
    color: var(--color-neutral-solid-gray-420);
    text-decoration: none;
    cursor: default;
  }

  .timeline-status {
    margin: 0;
    color: var(--color-neutral-solid-gray-600);
    font-size: var(--font-size-14);
  }

  .timeline-empty {
    padding: 2rem;
    border: 1px dashed var(--color-neutral-solid-gray-300);
    border-radius: var(--border-radius-8);
    color: var(--color-neutral-solid-gray-600);
    text-align: center;
  }

  .timeline-years {
    display: grid;
    gap: 2.5rem;
  }

  .year-section {
    display: grid;
    gap: 1rem;
  }

  @media (min-width: 48em) {
    .year-section {
      grid-template-columns: 5rem 1fr;
      align-items: start;
      gap: 1.5rem;
    }
  }

  .year-section__heading {
    margin: 0;
    color: var(--color-neutral-solid-gray-900);
    font-family: var(--font-family-mono);
    font-size: var(--font-size-22);
    line-height: var(--line-height-130);
  }

  @media (min-width: 48em) {
    .year-section__heading {
      position: sticky;
      inset-block-start: 1.5rem;
    }
  }

  .year-section__list {
    display: grid;
    gap: 1rem;
    list-style: none;
    margin: 0;
    padding: 0 0 0 1.25rem;
    border-inline-start: 2px solid var(--color-neutral-solid-gray-200);
  }

  .year-section__item {
    position: relative;
  }

  .year-section__item::before {
    content: '';
    position: absolute;
    inset-inline-start: calc(-1.25rem - 0.375rem - 1px);
    inset-block-start: 1.125rem;
    inline-size: 0.75rem;
    block-size: 0.75rem;
    border-radius: var(--border-radius-full);
    background-color: var(--color-neutral-white);
    border: 2px solid var(--color-key-800);
  }

  .auth-dialog {
    inline-size: min(100% - 2rem, 32rem);
    padding: 0;
    border: 1px solid var(--color-neutral-solid-gray-300);
    border-radius: var(--border-radius-12);
    background-color: var(--color-neutral-white);
    color: var(--color-neutral-solid-gray-800);
    box-shadow: var(--elevation-4);
  }

  .auth-dialog::backdrop {
    background-color: var(--color-neutral-opacity-gray-600);
  }

  .auth-dialog__inner {
    display: grid;
    gap: 1rem;
    padding: 1.5rem;
  }

  .auth-dialog__title {
    margin: 0;
    font-size: var(--font-size-20);
  }

  .auth-dialog__target,
  .auth-dialog__desc {
    margin: 0;
  }

  .auth-dialog__actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.75rem;
    margin-block-start: 0.5rem;
  }
</style>
