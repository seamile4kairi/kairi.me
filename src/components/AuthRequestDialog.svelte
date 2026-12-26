<script lang="ts">
  import type { TopicItem } from '../types/topic';

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let targetTopic = $state<TopicItem | null>(null);

  export function open(topic?: TopicItem): void {
    targetTopic = topic ?? null;
    dialogEl?.showModal();
  }
</script>

<dialog
  bind:this={dialogEl}
  class="auth-dialog"
  aria-labelledby="auth-dialog-title"
  closedby="any"
>
  <form method="dialog" class="auth-dialog__inner">
    <h2 id="auth-dialog-title" class="auth-dialog__title">限定公開トピックスの閲覧申請</h2>
    {#if targetTopic}
      <p class="auth-dialog__target">
        対象: <strong>{targetTopic.displayTitle}</strong>
      </p>
    {/if}
    <p class="auth-dialog__desc">
      この制作実績のクライアント名・詳細・実画像は限定公開です。Step 4 でここに Notion <code>Auth</code> DB 連動の閲覧申請フォーム（承認後に全件アンロック）を接続します。
    </p>
    <div class="auth-dialog__actions">
      <button type="submit" value="close" class="dads-button dads-button--secondary">
        閉じる
      </button>
    </div>
  </form>
</dialog>

<style>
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
