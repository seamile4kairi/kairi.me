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

## 5. Git ブランチ戦略（GitHub Flow）・チャット・コミット運用

- **ブランチ方針**:
  - `main` ブランチはマージ＆リリース専用とし、直接作業コミットを積まない。
  - **Step 4 完了まで**: `init` ブランチ上で作業し、まとまった段階で `main` へ PR を作成する。
  - **Step 5 以降（公開後の継続運用含む）**: タスク・機能・デザイン差分ごとに `main` から個別ブランチを切り、まとまり次第 `main` へ PR を出す（GitHub Flow）。
  - **マージ後のブランチ整理**: マージ済みリモートブランチは削除する（GitHub リポジトリ設定の「Automatically delete head branches」を有効化して自動削除運用とする）。
- **チャット運用と推奨モデル・推論強度の目安**:
  - 基本的に **「1 タスク（≒1 ブランチ）＝ 1 チャット」** で区切り、コンテキストの肥大化・混線を防ぐ。
  - **PM チャット ↔ 作業チャットの連携規約**: 独立したトップレベルチャット同士の直接メッセージ送信は行わず、**GitHub PR（本文・コメント）を両チャット間の正の連携ボード**とする。作業チャットは PR 本文にコード外成果物・次タスクへの申し送りまで自己完結する形で記載して PR URL（および短い監査依頼文）を提示し、PM チャットは監査結果を PR コメントへ残す。作業チャットは `gh pr view` で PR コメントを直接参照して修正対応する。
  - **複数ファイルにまたがる実装・認証／インフラ設定・Figma MCP 連携・設計相談**: `Gemini 4 Neon（High）`
  - **細かい CSS 微調整・文言修正・1〜2 ファイルの軽微な改修ループ**: `Gemini 4 Hydrogen（Medium / High）`
  - **難解な不具合調査・大幅な構造設計の見直し**: `Gemini 4 Neon（Extra）` または `Gemini 4 Carbon（High）`
- **進め方とコミット確認**:
  - バイブコーディング学習を兼ねているため、**「設計確認 → 実装 → ローカル動作確認 → コミット文面確認 → コミット実行」** のステップを必ず踏む（無断でコミットや次フェーズへの暴走をしない）。
  - 意図・責務が異なる変更は 1 コミットに混ぜず、論理単位で分割してコミットする。
- **PR 運用（人間レビュー＋将来の AI 自動検証の両立）**:
  - PR タイトルにもコミット規約と同じプレフィックス（`[add]`, `[fix]`, `[modify]`, `[improve]`, `[clean]`）を付与する。
  - PR 本文は [.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md) に従い、**「意図（Why）」「主な変更点（What）」「設計判断・スコープ外（Out of Scope）」「検証結果（チェックリスト＋実測事実）」「デプロイ・運用メモ（Deploy Notes）」「PM / 次タスクへの申し送り（Handoff Notes）」** を漏れなく構造化して記載する。
  - `docs/handoff-roadmap.md` を更新する PR では、冒頭の「最終更新」表記も必ず最新フェーズへ併せて更新する。
  - PR のタイトル・本文の事前確認は不要（PR 本体で直接確認・必要なら後から編集できるため、作成指示を受けたらそのまま作成して URL を報告する）。
- **コミットメッセージ規約**:
  - 1行目にプレフィックス＋端的な要約を書き、空行を挟んで箇条書きで変更点を示す。
  - 基本プレフィックス: `[add]`, `[fix]`, `[modify]`, `[improve]`, `[clean]`
  - 作業途中の区切りコミット: `[WIP:add]`, `[WIP:fix]`, `[WIP:modify]` 等
  - 一時的な変更: `[TMP:add]` 等

---

## 6. AI エージェントとの協働・コミュニケーション規約

川﨑さんの意思決定・学習を円滑に進めるため、設計相談や提案時は以下を徹底すること：

- **懸念点・デメリットは 3 要素で噛み砕いて説明する**: 端的な単語や技術用語だけで済ませず、必ず **「① 誰にとって（訪問者 / 管理者＝川﨑さん / 開発・運用側）」「② どのようなトラブル・不利益に繋がりかねないか」「③ 何がボトルネック（根本原因）になっているか」** を明示する。
- **「仕組み上の懸念点」と「不明点・情報不足」を混同しない**: 契約プラン・運用頻度・想定ペルソナなど、確認すれば判明する前提条件を思い込みでデメリット欄に混ぜない。不足情報がある場合は結論を急がず、「不明点」として切り分けて質問する。
- **一度に長文を詰め込みすぎず、段階的に進める**: iPad 等からの Remote Control で確認するケースもあるため、不明点の解消と設計確定は小分けに往復する（※論点 A〜D のボトルネックが相互依存しており、一括で見た方が判断しやすい場合のみまとめて提示してよい）。
- **論理単位でのコミット分割を標準とする**: 企図が異なる変更（例：公開ファイルの識別子整理・運用ガイドライン改定・ロードマップ更新・バックエンド実装・フロント UI 実装など）は、1 コミットにまとめず最初から分割案を提示する。

---

## 7. 詳細ドキュメント参照先

作業再開時は必ず以下の文書を先に読み込むこと：

- [docs/requirements-and-architecture.md](docs/requirements-and-architecture.md) — 確定済み要件・URL 設計・Notion DB 構造・データ＆画像パイプライン仕様
- [docs/handoff-roadmap.md](docs/handoff-roadmap.md) — Step 1〜4 の実装済み範囲と、Step 5（Figma 連携・Netlify デプロイ・デザイン刷新・本公開）の進捗・引き継ぎ事項
- [docs/design-rules.md](docs/design-rules.md) — Figma ファイル構成・DADS ベース Variables／Styles・コンポーネント対応表・a11y／機密分離規約
