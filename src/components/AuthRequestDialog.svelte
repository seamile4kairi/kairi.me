<script lang="ts">
  import { onMount } from 'svelte';
  import {
    authState,
    fetchSession,
    setPendingRequest,
  } from '../lib/auth-client.svelte';
  import type { TopicItem } from '../types/topic';

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let nameInputEl = $state<HTMLInputElement | null>(null);
  let noteInputEl = $state<HTMLTextAreaElement | null>(null);
  let targetTopic = $state<TopicItem | null>(null);

  let mode = $state<'form' | 'submitted'>('form');
  let applicantName = $state('');
  let applicantNote = $state('');
  let website = $state('');

  let nameTouched = $state(false);
  let nameError = $state('');
  let noteTouched = $state(false);
  let noteError = $state('');
  let submitError = $state('');
  let submitting = $state(false);

  let issuedInviteUrl = $state('');
  let copyStatus = $state('');
  let recheckStatus = $state('');
  let rechecking = $state(false);

  const snsLinks = [
    {
      label: 'X（旧 Twitter）で連絡する（最も気づきやすいです）',
      href: 'https://x.com/seamile',
    },
    {
      label: 'Facebook Messenger で連絡する',
      href: 'https://m.me/seamile',
    },
    {
      label: 'Instagram DM で連絡する',
      href: 'https://ig.me/m/seamile',
    },
  ] as const;

  const activeInviteUrl = $derived(issuedInviteUrl || authState.pendingInviteUrl || '');

  function validateName(value: string): string {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return 'お名前・ご所属を入力してください。';
    }
    if (trimmed.length < 2) {
      return '2 文字以上でご入力ください。';
    }
    if (trimmed.length > 100) {
      return '100 文字以内でご入力ください。';
    }
    return '';
  }

  function validateNote(value: string): string {
    if (value.trim().length > 1000) {
      return '1,000 文字以内でご入力ください。';
    }
    return '';
  }

  function handleNameBlur(): void {
    if (!nameTouched && applicantName.length === 0) return;
    nameTouched = true;
    nameError = validateName(applicantName);
  }

  function handleNameInput(): void {
    if (nameTouched && nameError) {
      nameError = validateName(applicantName);
    }
    if (submitError) submitError = '';
  }

  function handleNoteBlur(): void {
    if (!noteTouched && applicantNote.length === 0) return;
    noteTouched = true;
    noteError = validateNote(applicantNote);
  }

  function handleNoteInput(): void {
    if (noteTouched && noteError) {
      noteError = validateNote(applicantNote);
    }
    if (submitError) submitError = '';
  }

  export function open(topic?: TopicItem): void {
    targetTopic = topic ?? null;
    submitError = '';
    copyStatus = '';
    recheckStatus = '';

    if (authState.status === 'pending' && authState.pendingInviteUrl) {
      issuedInviteUrl = authState.pendingInviteUrl;
      mode = 'submitted';
    } else {
      mode = 'form';
      nameTouched = false;
      nameError = '';
      noteTouched = false;
      noteError = '';
    }

    dialogEl?.showModal();
  }

  function switchToNewRequestForm(): void {
    mode = 'form';
    applicantName = '';
    applicantNote = '';
    nameTouched = false;
    nameError = '';
    noteTouched = false;
    noteError = '';
    submitError = '';
    recheckStatus = '';
  }

  async function handleSubmit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    nameTouched = true;
    noteTouched = true;
    const nextNameError = validateName(applicantName);
    const nextNoteError = validateNote(applicantNote);
    nameError = nextNameError;
    noteError = nextNoteError;

    if (nextNameError) {
      nameInputEl?.focus();
      return;
    }
    if (nextNoteError) {
      noteInputEl?.focus();
      return;
    }

    submitting = true;
    submitError = '';

    try {
      const res = await fetch('/api/auth/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          name: applicantName.trim(),
          note: applicantNote.trim(),
          requestedTopicId: targetTopic?.id ?? '',
          website,
        }),
      });

      const data = (await res.json()) as {
        status?: string;
        requestId?: string;
        inviteUrl?: string;
        message?: string;
      };

      if (!res.ok || !data.requestId || !data.inviteUrl) {
        submitError =
          data.message ?? '申請の送信に失敗しました。時間をおいて再度お試しください。';
        return;
      }

      setPendingRequest(data.requestId, data.inviteUrl);
      issuedInviteUrl = data.inviteUrl;
      applicantName = '';
      applicantNote = '';
      nameTouched = false;
      nameError = '';
      noteTouched = false;
      noteError = '';
      mode = 'submitted';
    } catch {
      submitError = '通信エラーが発生しました。接続をご確認のうえ再度お試しください。';
    } finally {
      submitting = false;
    }
  }

  async function copyInviteUrl(): Promise<void> {
    if (!activeInviteUrl) return;
    try {
      await navigator.clipboard.writeText(activeInviteUrl);
      copyStatus = '控え用リンクをコピーしました。';
    } catch {
      copyStatus = 'コピーに失敗しました。URL を手動で選択してコピーしてください。';
    }
  }

  async function handleRecheck(): Promise<void> {
    rechecking = true;
    recheckStatus = '';
    const nextStatus = await fetchSession(true);
    rechecking = false;

    if (nextStatus === 'approved') {
      dialogEl?.close();
    } else if (nextStatus === 'pending') {
      recheckStatus = '現在まだ承認待ちです。承認後に再度お試しください。';
    } else {
      recheckStatus = '申請が取り消されたか確認できませんでした。必要に応じて再申請してください。';
    }
  }

  function handleDialogClose(): void {
    if (dialogEl) {
      dialogEl.returnValue = '';
    }
  }

  // closedby="any" 非対応ブラウザ（Safari 等）向けのライトディスミス・フォールバック
  onMount(() => {
    const dialog = dialogEl;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent): boolean => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  });
</script>

<dialog
  bind:this={dialogEl}
  class="auth-dialog"
  aria-labelledby="auth-dialog-title"
  closedby="any"
  onclose={handleDialogClose}
>
  <div class="auth-dialog__inner">
    <div class="auth-dialog__header">
      <h2 id="auth-dialog-title" class="auth-dialog__title">
        {#if mode === 'submitted'}
          閲覧申請を受け付けました
        {:else}
          限定公開トピックスの閲覧申請
        {/if}
      </h2>
      <form method="dialog">
        <button
          type="submit"
          value="close"
          class="auth-dialog__close-icon"
          aria-label="モーダルを閉じる"
        >
          ×
        </button>
      </form>
    </div>

    {#if mode === 'form'}
      {#if targetTopic}
        <p class="auth-dialog__target">
          対象: <strong>{targetTopic.displayTitle}</strong>
        </p>
      {/if}

      <p class="auth-dialog__desc">
        クライアント企業名・詳細解説・実画像は承認制で公開しています。承認されると、このサイト上のすべての限定公開トピックスをご覧いただけます。
      </p>

      <form
        class="auth-form"
        method="POST"
        action="/api/auth/request"
        novalidate
        onsubmit={handleSubmit}
      >
        <div class="auth-field">
          <label for="auth-name" class="auth-field__label">
            お名前・ご所属 <span class="auth-field__required">（必須）</span>
          </label>
          <p id="auth-name-hint" class="auth-field__hint">
            例：「株式会社〇〇 採用担当 △△」「SNS ハンドル名」など（100 文字以内）
          </p>
          <input
            bind:this={nameInputEl}
            id="auth-name"
            name="name"
            type="text"
            class="auth-field__input"
            required
            minlength="2"
            maxlength="100"
            enterkeyhint="next"
            autofocus
            aria-invalid={nameError ? 'true' : 'false'}
            aria-describedby={nameError ? 'auth-name-hint auth-name-error' : 'auth-name-hint'}
            bind:value={applicantName}
            onblur={handleNameBlur}
            oninput={handleNameInput}
          />
          {#if nameError}
            <p id="auth-name-error" class="auth-field__error" role="alert">
              {nameError}
            </p>
          {/if}
        </div>

        <div class="auth-field">
          <label for="auth-note" class="auth-field__label">
            備考・ご用件 <span class="auth-field__optional">（任意）</span>
          </label>
          <p id="auth-note-hint" class="auth-field__hint">
            閲覧の目的やメッセージがあればご記入ください（1,000 文字以内）。メールアドレス等の個人情報は不要です。
          </p>
          <textarea
            bind:this={noteInputEl}
            id="auth-note"
            name="note"
            class="auth-field__textarea"
            rows="3"
            maxlength="1000"
            aria-invalid={noteError ? 'true' : 'false'}
            aria-describedby={noteError ? 'auth-note-hint auth-note-error' : 'auth-note-hint'}
            bind:value={applicantNote}
            onblur={handleNoteBlur}
            oninput={handleNoteInput}
          ></textarea>
          {#if noteError}
            <p id="auth-note-error" class="auth-field__error" role="alert">
              {noteError}
            </p>
          {/if}
        </div>

        <!-- スパム対策の Honeypot 項目（支援技術・キーボード操作から除外） -->
        <div class="visually-hidden" aria-hidden="true">
          <label for="auth-website">Website</label>
          <input
            id="auth-website"
            name="website"
            type="text"
            tabindex="-1"
            autocomplete="off"
            bind:value={website}
          />
        </div>

        <p class="auth-form__note">
          ※ 認証状態の保持にはブラウザの Cookie を有効にする必要があります。
        </p>

        {#if submitError}
          <p class="auth-form__alert" role="alert">{submitError}</p>
        {/if}

        <div class="auth-dialog__actions">
          <button
            type="button"
            class="dads-button dads-button--secondary"
            onclick={() => dialogEl?.close()}
          >
            キャンセル
          </button>
          <button type="submit" class="dads-button" disabled={submitting}>
            {submitting ? '送信中…' : '閲覧を申請する'}
          </button>
        </div>
      </form>
    {:else}
      <p class="auth-dialog__desc">
        申請を受け付けました（現在<strong>承認待ち</strong>です）。<br />
        同じブラウザであれば、承認後にサイトを再読み込みするだけで自動的にロックが解除されます。
      </p>

      {#if activeInviteUrl}
        <div class="auth-invite-box">
          <label for="auth-invite-url" class="auth-field__label">
            別端末・別ブラウザ用の控えリンク
          </label>
          <div class="auth-invite-box__row">
            <input
              id="auth-invite-url"
              type="text"
              class="auth-invite-box__input"
              readonly
              value={activeInviteUrl}
              onclick={(e) => e.currentTarget.select()}
            />
            <button
              type="button"
              class="dads-button dads-button--secondary auth-invite-box__copy"
              onclick={copyInviteUrl}
            >
              コピー
            </button>
          </div>
          {#if copyStatus}
            <p class="auth-invite-box__status" role="status" aria-live="polite">
              {copyStatus}
            </p>
          {/if}
        </div>
      {/if}

      <section class="auth-sns-box" aria-labelledby="auth-sns-heading">
        <h3 id="auth-sns-heading" class="auth-sns-box__title">
          お急ぎの場合・承認完了の連絡をご希望の方へ
        </h3>
        <p class="auth-sns-box__desc">
          メールアドレスを預からない方針のため自動メール通知は行っていません。お急ぎの場合は、申請時のお名前・ご所属を添えて以下からご連絡ください。
        </p>
        <ul class="auth-sns-box__list" role="list">
          {#each snsLinks as sns (sns.href)}
            <li>
              <a href={sns.href} target="_blank" rel="noopener noreferrer">
                {sns.label}
              </a>
            </li>
          {/each}
        </ul>
      </section>

      {#if recheckStatus}
        <p class="auth-recheck-status" role="status" aria-live="polite">
          {recheckStatus}
        </p>
      {/if}

      <div class="auth-dialog__actions auth-dialog__actions--split">
        <button
          type="button"
          class="auth-link-btn"
          onclick={switchToNewRequestForm}
        >
          別の内容で申請し直す
        </button>
        <div class="auth-dialog__actions-group">
          <button
            type="button"
            class="dads-button dads-button--secondary"
            disabled={rechecking}
            onclick={handleRecheck}
          >
            {rechecking ? '確認中…' : '承認状況を確認'}
          </button>
          <button
            type="button"
            class="dads-button"
            onclick={() => dialogEl?.close()}
          >
            閉じる
          </button>
        </div>
      </div>
    {/if}
  </div>
</dialog>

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

  .auth-dialog {
    inline-size: min(100% - 2rem, 36rem);
    max-block-size: calc(100dvh - 2rem);
    padding: 0;
    border: 1px solid var(--color-neutral-solid-gray-300);
    border-radius: var(--border-radius-12);
    background-color: var(--color-neutral-white);
    color: var(--color-neutral-solid-gray-800);
    box-shadow: var(--elevation-4);
    overflow: auto;
  }

  .auth-dialog:modal {
    overscroll-behavior: contain;
  }

  .auth-dialog::backdrop {
    background-color: var(--color-neutral-opacity-gray-600);
    overflow: hidden;
    overscroll-behavior: contain;
  }

  .auth-dialog__inner {
    display: grid;
    gap: 1.125rem;
    padding: 1.5rem;
  }

  .auth-dialog__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
  }

  .auth-dialog__title {
    margin: 0;
    font-size: var(--font-size-20);
  }

  .auth-dialog__close-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-inline-size: 2.5rem;
    min-block-size: 2.5rem;
    border: 1px solid var(--color-neutral-solid-gray-300);
    border-radius: var(--border-radius-8);
    background-color: var(--color-neutral-white);
    color: var(--color-neutral-solid-gray-800);
    font: inherit;
    font-size: var(--font-size-20);
    line-height: 1;
    cursor: pointer;
  }

  .auth-dialog__close-icon:hover {
    background-color: var(--color-neutral-solid-gray-100);
  }

  .auth-dialog__target,
  .auth-dialog__desc {
    margin: 0;
  }

  .auth-dialog__target {
    padding: 0.625rem 0.875rem;
    border-radius: var(--border-radius-8);
    background-color: var(--color-neutral-solid-gray-50);
    font-size: var(--font-size-14);
  }

  .auth-form {
    display: grid;
    gap: 1rem;
  }

  .auth-field {
    display: grid;
    gap: 0.375rem;
  }

  .auth-field__label {
    color: var(--color-neutral-solid-gray-900);
    font-size: var(--font-size-16);
    font-weight: var(--font-weight-700);
  }

  .auth-field__required {
    color: var(--color-semantic-error-1);
    font-size: var(--font-size-14);
  }

  .auth-field__optional {
    color: var(--color-neutral-solid-gray-600);
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-400);
  }

  .auth-field__hint {
    margin: 0;
    color: var(--color-neutral-solid-gray-600);
    font-size: var(--font-size-14);
    line-height: var(--line-height-150);
  }

  .auth-field__input,
  .auth-field__textarea {
    inline-size: 100%;
    padding: 0.75rem;
    border: 1px solid var(--color-neutral-solid-gray-600);
    border-radius: var(--border-radius-8);
    background-color: var(--color-neutral-white);
    color: var(--color-neutral-solid-gray-900);
    font: inherit;
    font-size: max(1rem, 1em);
    line-height: var(--line-height-150);
  }

  .auth-field__input {
    min-block-size: 3rem;
  }

  .auth-field__textarea {
    line-height: var(--line-height-160);
    resize: vertical;
  }

  .auth-field__input:user-invalid,
  .auth-field__input[aria-invalid='true'],
  .auth-field__textarea:user-invalid,
  .auth-field__textarea[aria-invalid='true'] {
    border-color: var(--color-semantic-error-1);
  }

  .auth-field__error,
  .auth-form__alert {
    margin: 0;
    color: var(--color-semantic-error-1);
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-700);
  }

  .auth-form__alert {
    padding: 0.75rem 1rem;
    border: 1px solid var(--color-semantic-error-1);
    border-radius: var(--border-radius-8);
    background-color: var(--color-primitive-red-50);
  }

  .auth-form__note {
    margin: 0;
    color: var(--color-neutral-solid-gray-600);
    font-size: var(--font-size-14);
  }

  .auth-invite-box {
    display: grid;
    gap: 0.5rem;
    padding: 1rem;
    border: 1px solid var(--color-neutral-solid-gray-200);
    border-radius: var(--border-radius-8);
    background-color: var(--color-neutral-solid-gray-50);
  }

  .auth-invite-box__row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .auth-invite-box__input {
    flex: 1 1 14rem;
    min-block-size: 3rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--color-neutral-solid-gray-500);
    border-radius: var(--border-radius-8);
    background-color: var(--color-neutral-white);
    color: var(--color-neutral-solid-gray-900);
    font-family: var(--font-family-mono);
    font-size: max(1rem, 0.875rem);
  }

  .auth-invite-box__copy {
    flex: 0 0 auto;
  }

  .auth-invite-box__status,
  .auth-recheck-status {
    margin: 0;
    color: var(--color-primitive-green-900);
    font-size: var(--font-size-14);
    font-weight: var(--font-weight-700);
  }

  .auth-recheck-status {
    color: var(--color-neutral-solid-gray-800);
    padding: 0.625rem 0.875rem;
    border-radius: var(--border-radius-8);
    background-color: var(--color-primitive-yellow-50);
    border: 1px solid var(--color-primitive-yellow-700);
  }

  .auth-sns-box {
    display: grid;
    gap: 0.5rem;
    padding: 1rem;
    border: 1px solid var(--color-neutral-solid-gray-200);
    border-radius: var(--border-radius-8);
    background-color: var(--color-neutral-white);
  }

  .auth-sns-box__title {
    margin: 0;
    font-size: var(--font-size-16);
  }

  .auth-sns-box__desc {
    margin: 0;
    color: var(--color-neutral-solid-gray-700);
    font-size: var(--font-size-14);
  }

  .auth-sns-box__list {
    display: grid;
    gap: 0.375rem;
    margin: 0.25rem 0 0;
    padding-inline-start: 1.25rem;
    font-size: var(--font-size-14);
  }

  .auth-dialog__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.75rem;
    margin-block-start: 0.25rem;
  }

  .auth-dialog__actions--split {
    justify-content: space-between;
    align-items: center;
  }

  .auth-dialog__actions-group {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .auth-link-btn {
    padding: 0.5rem 0;
    border: 0;
    background: transparent;
    color: var(--color-key-900);
    font: inherit;
    font-size: var(--font-size-14);
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }

  .auth-link-btn:hover {
    color: var(--color-key-1000);
  }
</style>
