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
    padding: 0.25rem 0.75rem;
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-control);
    background-color: var(--color-bg-subtle);
    font-size: var(--font-size-14);
    line-height: var(--line-height-130);
  }

  .auth-pill--approved {
    border-color: var(--color-status-success-border);
    background-color: var(--color-status-success-bg);
    color: var(--color-status-success-text);
  }

  .auth-pill--pending {
    border-color: var(--color-status-warning-border);
    background-color: var(--color-status-warning-bg);
    color: var(--color-status-warning-text);
  }

  .auth-pill__label {
    font-weight: var(--font-weight-bold);
  }

  .auth-pill__meta {
    font-weight: var(--font-weight-regular);
  }

  .auth-pill__action {
    padding: 0.1875rem 0.625rem;
    border: 1px solid currentColor;
    border-radius: var(--radius-control);
    background-color: var(--color-bg-surface);
    color: inherit;
    font: inherit;
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-bold);
    cursor: pointer;
  }

  .auth-pill__action:hover:not(:disabled) {
    background-color: var(--color-bg-muted);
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
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-surface);
    background-color: var(--color-bg-surface);
    color: var(--color-text-primary);
    box-shadow: var(--shadow-toast);
  }

  .auth-notice--success {
    border-color: var(--color-status-success-border);
    background-color: var(--color-status-success-bg);
    color: var(--color-status-success-text);
  }

  .auth-notice--error {
    border-color: var(--color-status-error-border);
    background-color: var(--color-status-error-bg);
    color: var(--color-status-error-text);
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
    font-weight: var(--font-weight-bold);
  }

  .auth-notice__close {
    padding: 0.25rem 0.75rem;
    border: 1px solid var(--color-border-input-readonly);
    border-radius: var(--radius-control);
    background-color: var(--color-bg-surface);
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-medium);
    cursor: pointer;
  }
</style>
