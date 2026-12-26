# AGENTS.md — kairi.me 開発ガイドライン

本リポジトリは川﨑 海里（Kairi Kawasaki）のポートフォリオサイト `kairi.me` のソースコードです。AI エージェント（Antigravity 等）は以下の技術制約・セキュリティ要件・開発フローを厳守して作業を進めてください。

---

## 1. 技術スタックと絶対制約

- **フレームワーク**: Astro 7 (`output: 'static'` を基本とし、必要な API / 保護ルートのみ `export const prerender = false` で Netlify Functions 上で実行)
- **フロントエンド動的 UI**: **Svelte 5**（Runes 構文 `$props()`, `$state()`, `$derived()`）。
  - **React / JSX の導入は厳禁**（スクリプト・DOM・`<style>` が分離された `.astro` / `.svelte` に統一する）。
- **デザイン基盤**: デジタル庁デザインシステム（DADS）`@digital-go-jp/design-tokens` ＋ Vanilla CSS。
  - Step 4 までは素の DADS トークンとセマンティック HTML で機能・情報設計（IA）を固め、独自トーンへのビジュアルカスタムや新規セクション追加は Step 5（Figma 連携）で行う。
- **CMS / データソース**: Notion API (`@notionhq/client` v5 / API version `2025-09-03` の `dataSources.query`・`views` API を使用)。
- **画像処理**: `astro:assets` + `sharp`（ビルド時にローカル静的画像および Notion 画像を `.webp` へ自動変換・圧縮）。
- **ホスティング想定**: Netlify (`@astrojs/netlify`)。

---

## 2. 開発コマンド

```sh
npm start          # ローカル開発サーバー起動 (astro dev)
npm run check      # Astro / Svelte / TypeScript 型チェック
npm run build      # 本番ビルド (.webp 生成・静的 HTML 出力・SSR Function バンドル)
npm run preview    # ビルド成果物のプレビュー
```

※ `package.json` の `"dev": "astro dev"` は `netlify dev` 等の外部ツールによる自動検出互換のため残してある。

---

## 3. セキュリティ・機密情報保護ルール（最重要）

1. **非公開案件（`isPrivate: true`）の完全遮断**:
   - 静的ビルドされる HTML / JS / 公開画像（`dist/` および `public/`）には、`isPrivate: true` の案件の **`Title`（実案件名）・`Stakeholder`（クライアント名）・`Link`・`LinkArchived`・詳細本文ブロック・元のカバー画像および先方ドメイン URL** を一切含めてはならない。
   - 公開ビルドには `TitleAlt` と不可逆縮小＋ブラー済みの `/thumbs/<id>-masked.webp` のみを出力し、アンロック用の実データ・実画像は公開ディレクトリ外の `.cache/`（本番ではサーバー側キャッシュ / Netlify Blobs / API 経由）でのみ扱うこと。
   - ビルド後は `dist/` 配下に非公開クライアント名が含まれていないことを検証すること。
2. **環境変数・個人情報**:
   - `NOTION_TOKEN` 等のシークレットは `.env`（Git 管理外）および Netlify 環境変数のみで管理し、`PUBLIC_` プレフィックスを絶対に付与しない。
   - 認証フローにおいてメールアドレス等の個人情報（PII）は保持しない方針とする。

---

## 4. UI / マークアップ規約

- **インタラクティブ要素のネスト禁止**: カード全体や行全体をクリック領域にする場合は Stretched Link パターン（内部の単一 `<a>` または `<button>` の `::after` 擬似要素を親要素全体に広げる）を用い、タッパブルな要素の中に別のリンク・ボタンを入れ子にしない。
- **アクセシビリティ・Web 標準**:
  - `<html lang="ja">` と `<meta name="text-scale" content="scale" />` を維持し、`:root` や `html` に固定 `font-size` を指定しない（`rem` / 単位なし `line-height` を使用）。
  - モーダルにはネイティブ `<dialog>`（`.showModal()`）を使用する。
  - 日付表記は `YYYY-MM-DD` 形式（期間の場合は `<i aria-label="から">~</i>` で連結）で統一する。

---

## 5. Git ブランチ戦略（GitHub Flow）とコミット運用

- **ブランチ方針**:
  - `main` ブランチはマージ＆リリース専用とし、直接作業コミットを積まない。
  - **Step 4 完了まで**: `init` ブランチ上で作業し、まとまった段階で `main` へ PR を作成する。
  - **Step 5 以降**: タスク・機能・デザイン差分ごとに個別ブランチを切り、まとまり次第 `main` へ PR を出す（GitHub Flow）。
- **進め方とコミット確認**:
  - バイブコーディング学習を兼ねているため、**「設計確認 → 実装 → ローカル動作確認 → コミット文面確認 → コミット実行」** のステップを必ず踏む（無断でコミットや次フェーズへの暴走をしない）。
- **コミットメッセージ規約**:
  - 1行目にプレフィックス＋端的な要約を書き、空行を挟んで箇条書きで変更点を示す。
  - 基本プレフィックス: `[add]`, `[fix]`, `[modify]`, `[improve]`, `[clean]`
  - 作業途中の区切りコミット: `[WIP:add]`, `[WIP:fix]`, `[WIP:modify]` 等
  - 一時的な変更: `[TMP:add]` 等

---

## 6. 詳細ドキュメント参照先

作業再開時は必ず以下の2文書を先に読み込むこと：

- [docs/requirements-and-architecture.md](docs/requirements-and-architecture.md) — 確定済み要件・URL 設計・Notion DB 構造・データ＆画像パイプライン仕様
- [docs/handoff-roadmap.md](docs/handoff-roadmap.md) — Step 1〜3 の実装済み範囲と、Step 4（認証・通知）・Step 5（Figma 連携・デプロイ）の引き継ぎ事項・未決検討ポイント
