<script lang="ts">
  import { onMount } from 'svelte';
  import {
    authState,
    dismissNotice,
    fetchSession,
    formatExpiresAtLabel,
    initAuth,
    lockSession,
  } from '../lib/auth-client.svelte';

  onMount(() => {
    void initAuth();
  });

  const expiresLabel = $derived(formatExpiresAtLabel(authState.expiresAt));
</script>

<div class="auth-status-wrap">
  {#if authState.status === 'approved'}
    <div class="auth-pill auth-pill--approved">
      <span class="auth-pill__label">
        限定公開 閲覧中
        {#if expiresLabel}
          <span class="auth-pill__meta">（{expiresLabel}）</span>
        {/if}
      </span>
      <button
        type="button"
        class="auth-pill__action"
        disabled={authState.busy}
        onclick={() => void lockSession()}
      >
        ロックする
      </button>
    </div>
  {:else if authState.status === 'pending'}
    <div class="auth-pill auth-pill--pending">
      <span class="auth-pill__label">閲覧申請：承認待ち</span>
      <button
        type="button"
        class="auth-pill__action"
        disabled={authState.busy}
        onclick={() => void fetchSession(true)}
      >
        状況を確認
      </button>
    </div>
  {/if}
</div>

{#if authState.notice}
  <div
    class="auth-notice"
    class:auth-notice--success={authState.notice.type === 'success'}
    class:auth-notice--error={authState.notice.type === 'error'}
    role={authState.notice.type === 'error' ? 'alert' : 'status'}
    aria-live={authState.notice.type === 'error' ? 'assertive' : 'polite'}
  >
    <div class="dads-container auth-notice__inner">
      <p class="auth-notice__text">{authState.notice.text}</p>
      <button
        type="button"
        class="auth-notice__close"
        onclick={dismissNotice}
        aria-label="通知を閉じる"
      >
        閉じる
      </button>
    </div>
  </div>
{/if}

<style>
  .auth-status-wrap {
    display: flex;
    align-items: center;
  }

  .auth-pill {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    padding: 0.25rem 0.625rem;
    border: 1px solid var(--color-neutral-solid-gray-300);
    border-radius: var(--border-radius-8);
    background-color: var(--color-neutral-solid-gray-50);
    font-size: var(--font-size-14);
    line-height: var(--line-height-130);
  }

  .auth-pill--approved {
    border-color: var(--color-semantic-success-2);
    background-color: var(--color-primitive-green-50);
    color: var(--color-primitive-green-1000);
  }

  .auth-pill--pending {
    border-color: var(--color-primitive-yellow-700);
    background-color: var(--color-primitive-yellow-50);
    color: var(--color-neutral-solid-gray-900);
  }

  .auth-pill__label {
    font-weight: var(--font-weight-700);
  }

  .auth-pill__meta {
    font-weight: var(--font-weight-400);
  }

  .auth-pill__action {
    padding: 0.1875rem 0.5rem;
    border: 1px solid currentColor;
    border-radius: var(--border-radius-4);
    background-color: var(--color-neutral-white);
    color: inherit;
    font: inherit;
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-700);
    cursor: pointer;
  }

  .auth-pill__action:hover:not(:disabled) {
    background-color: var(--color-neutral-solid-gray-100);
  }

  .auth-pill__action:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .auth-notice {
    position: fixed;
    inset-block-end: 1rem;
    inset-inline: 1rem;
    z-index: 50;
    max-inline-size: 48rem;
    margin-inline: auto;
    border: 1px solid var(--color-neutral-solid-gray-420);
    border-radius: var(--border-radius-8);
    background-color: var(--color-neutral-white);
    color: var(--color-neutral-solid-gray-900);
    box-shadow: var(--elevation-3);
  }

  .auth-notice--success {
    border-color: var(--color-semantic-success-2);
    background-color: var(--color-primitive-green-50);
  }

  .auth-notice--error {
    border-color: var(--color-semantic-error-1);
    background-color: var(--color-primitive-red-50);
  }

  .auth-notice__inner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.75rem 1rem;
    width: 100%;
  }

  .auth-notice__text {
    margin: 0;
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-700);
  }

  .auth-notice__close {
    padding: 0.25rem 0.625rem;
    border: 1px solid var(--color-neutral-solid-gray-500);
    border-radius: var(--border-radius-4);
    background-color: var(--color-neutral-white);
    color: var(--color-neutral-solid-gray-900);
    font: inherit;
    font-size: var(--font-size-14);
    cursor: pointer;
  }
</style>
