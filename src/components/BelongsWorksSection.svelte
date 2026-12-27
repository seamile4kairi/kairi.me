<script lang="ts">
  import { onMount } from 'svelte';
  import { applySecretToTopic, initAuth } from '../lib/auth-client.svelte';
  import type { TopicItem } from '../types/topic';
  import AuthRequestDialog from './AuthRequestDialog.svelte';
  import TimelineWorkCard from './TimelineWorkCard.svelte';

  interface Props {
    works: TopicItem[];
  }

  let { works }: Props = $props();
  let authDialog = $state<ReturnType<typeof AuthRequestDialog> | null>(null);
  let mounted = $state(false);

  onMount(() => {
    mounted = true;
    void initAuth();
  });

  const resolvedWorks = $derived(
    mounted ? works.map((work) => applySecretToTopic(work)) : works,
  );
</script>

{#if resolvedWorks.length === 0}
  <p class="empty-works">現在公開中の関連制作実績はありません。</p>
{:else}
  <ol class="org-works-list" role="list">
    {#each resolvedWorks as work, idx (work.id)}
      <li>
        <TimelineWorkCard
          topic={work}
          prioritizeImage={idx === 0}
          showBelongsLink={false}
          onRequestAuth={(t) => authDialog?.open(t)}
        />
      </li>
    {/each}
  </ol>
{/if}

<AuthRequestDialog bind:this={authDialog} />

<style>
  .org-works-list {
    display: grid;
    gap: 1rem;
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .empty-works {
    margin: 0;
    color: var(--color-neutral-solid-gray-600);
  }
</style>
