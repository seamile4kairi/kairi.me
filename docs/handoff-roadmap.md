# 開発ロードマップ・引き継ぎガイド

最終更新: Step 5-B-1 完了時点（コード側 Semantic トークン導入完了・Figma 同期は 5-B-2 冒頭へ申し送り）

---

## 1. 現在の進捗サマリー

Step 4 完了をもって、本ポートフォリオサイトの**基礎的な機能実装（CMS 連携・画像処理・情報設計・認証／機密保護）はすべて完了**している。

| ステップ | 状態 | 内容 |
| :--- | :--- | :--- |
| **Step 1** | **完了** | Astro 7 + Svelte 5 + `@astrojs/netlify` + `sharp` + `@digital-go-jp/design-tokens`（素の DADS）基盤構築、ローカル静的画像の自動 `.webp` 変換設定 |
| **Step 2** | **完了** | Notion API（`Topics` / `Skills` ビュー順同期 / `Organizations`）取得パイプライン、カバー画像の WebP 圧縮＆非公開ブラー生成、タイムライン＆フィルター UI（`表示: 注目 / すべて`・`担当領域`＋リセット） |
| **Step 3** | **完了** | Notion 本文ブロック HTML レンダラー、`Work` 詳細ページ（`/topic/[id]`）、所属組織詳細ページ（`/belongs/[slug]`）、`Belongs` 付き `Event` 行からの `/belongs/[slug]` 全体リンク導線 |
| **Step 4** | **完了** | Notion `Auth` DB 連動の承認制認証（HMAC-SHA256 署名付き `HttpOnly` Cookie）・`?key=` 即時アンロック＆URL 除去・`ExpiresAt` 判定（日付のみ JST 23:59:59 / 時刻指定）・保護画像配信 `/api/media/[file]`・`includeFiles` SSR バンドル同梱・閲覧申請モーダル＆SNS DM 案内（詳細仕様は [docs/requirements-and-architecture.md](./requirements-and-architecture.md) 参照） |
| **Step 5** | **進行中（5-A / 5-C / 5-B-1 完了）** | Figma 連携基盤＆デザインルール整備（5-A 完了）・Netlify デプロイフロー構築（5-C 完了）・独自トーンの Semantic トークン基盤構築（5-B-1 完了）・Figma 同期＆既存画面 UI ブラッシュアップ（5-B-2）・新規セクション追加（5-B-3）・本公開 |

---

## 2. Step 5 タスク分割・実施順

実施順は **`A → C → B-n → 本公開（独自ドメイン切替）`** とする（ブランチ・チャット・コミットの共通運用ルールは [AGENTS.md](../AGENTS.md) を参照）。  
`C`（Netlify 連携・Deploy Preview）を `B-n` の前に通しておくことで、以降の UI 改修 PR ごとに自動プレビュー URL が発行され、Mac だけでなく iPad・スマホ実機からも毎回確認しながら進められる。

| 順番 | タスク（ブランチ／チャット単位） | 主な実施内容 | 推奨モデル・推論強度 |
| :---: | :--- | :--- | :--- |
| **1** | **5-A：Figma 連携基盤 ＆ デザインルール整備（完了）**<br>`docs/figma-design-rules` | ・Figma MCP（`figma_figma`）読み書き疎通・Starter プラン検証完了<br>・`KairiMe_Portfolio` ファイル作成、DADS Variables（`Primitives` / `Semantic`［Light 単体］ / `Layout & Radius`）登録＆更新受け入れ確認、Text/Effect Styles・UI コンポーネント 12 種＆Material Symbols アイコン 4 種・実装済み 4 画面（`1440px` / `320px`）取り込み完了<br>・デザインルール文書（[docs/design-rules.md](./design-rules.md)）整備完了（Code Connect は Step 5-B-2 完了後の別タスクとして計画） | **Gemini 4 Neon（High）**<br>複数ツール連携・トークン設計・ルール文書化を一貫して行うため |
| **2** | **5-C：Netlify デプロイフロー構築（仮公開疎通・完了）**<br>`infra/netlify-deploy` | ・Netlify 新規サイト `kairime-whois`（`https://kairime-whois.netlify.app` / 既存 `kairime-2010` 非干渉）作成・GitHub `main` 連携・環境変数 6 件（全件 `is_secret: true` / `builds,functions,runtime`・`AUTH_SESSION_SECRET` 新規生成）・公開リポジトリ向け `Untrusted deploys policy: Require approval` 設定完了<br>・クリーンビルド時の公開画像 404 不具合を解消（`astro.config.mjs` `astro:build:done` で `public/thumbs`・`public/icons` を `dist/` へ同期）<br>・仮公開検索避け（`netlify.toml` `X-Robots-Tag: noindex, nofollow`）＆仮公開デフォルトドメイン一時転送（`kairime-whois.netlify.app/*` → `https://kairi.me/` 302）・Netlify Build Hook 発行 → GitHub Actions `workflow_dispatch`（`.github/workflows/rebuild.yml` / Secret `NETLIFY_BUILD_HOOK_URL`）構築完了（Notion Personal プランはボタン Webhook 非対応のため `workflow_dispatch` を主導線化）<br>・PR #4 Deploy Preview 上で静的ページ・WebP 画像・`Secure` Cookie・`?key=` 認証＆44 件の非公開差分取得・`/api/media/[file]` 保護画像配信・全 51 ページ漏洩 0 件を検証完了 | **Gemini 4 Neon（High）**<br>環境変数・認証 Cookie・ビルド成果物など本番障害に直結する設定を確実に検証するため |
| **3** | **5-B-1：デザイントークン・独自トーン調整（完了）**<br>`design/custom-tokens` | ・`src/styles/custom-tokens.css`（Semantic 変数レイヤー）を新設し、DADS Primitive を上書きせず全 CSS・Astro・Svelte の参照先を Semantic 変数へ全面移行完了<br>・独自トーン確定：「淡い生成り紙面（`#F8F7F4` / `#FDFCFA`）× 墨黒（`#1A1917`）× ベロ藍（`#1E4B7A`：北斎『富嶽三十六景 登戸浦』由来）」、角丸の役割分離（読む面 `4px`・最小 `2px`／アクション部品ピル `9999px`）、控えめな接地影による「押せる感」、`DM Sans`＋`Zen Kaku Gothic New`（4 段階ウェイト `400/500/700/900`・西暦の脱等幅＆`tabular-nums`）、全テキスト WCAG AA 4.5:1 以上を算出確認<br>・[docs/design-rules.md](./design-rules.md) に確定トークン値と 1:1 対応表を反映（Figma 側への反映は Starter MCP レート制限到達により Step 5-B-2 冒頭へ移管、共通フォールバック画像 `src/assets/no-image.png` 差し替えも Step 5-B-2 へ移管） | **Gemini 4 Hydrogen（High）**<br>または **Gemini 4 Neon（Medium）**<br>CSS トークン中心の軽快な往復作業のため |
| **4** | **5-B-2：Figma 同期 ＆ 既存画面の UI ブラッシュアップ**<br>例：`design/refine-pages` | ・**冒頭タスク**：Figma Professional プラン契約 → Step 5-B-1 で確定したトークン／スタイル（`Semantic` 38 変数・`radius/2`・`DM Sans`＋`Zen Kaku Gothic New`・ウォーム墨色シャドウ）を `KairiMe_Portfolio` へ一括同期し、`03 Screens` 全 10 画面（Desktop `1440px` / Mobile `320px`）でトーン・角丸・タイポグラフィ微調整と WCAG AA 検証を実施<br>・Figma で更新されたトップ・詳細・所属・申請モーダルの UI 差分をコードへ反映<br>・共通フォールバック画像（`src/assets/no-image.png`）の差し替え<br>・レスポンシブ／アクセシビリティ（コントラスト・フォーカス・テキスト拡大）確認 | **Gemini 4 Neon（High）**<br>Figma 同期と複数 Svelte コンポーネントのマークアップ・スタイル・a11y を跨いで調整するため |
| **5** | **5-B-3：新規セクション／コンテンツ追加 ＆ 公開メタ整備**<br>例：`feat/profile-and-meta` | ・新規セクション（自己紹介・スキルサマリー等）の追加（Notion 連携拡張が必要な場合を含む）<br>・OGP / favicon / `canonical` / `robots.txt` 等の公開向けメタ情報整備 | **Gemini 4 Neon（High）**<br>新規コンポーネント設計やデータ構造拡張が絡むため（軽い文言・メタ調整のみなら `Hydrogen（High）` で可） |
| **6** | **本公開（カスタムドメイン切替）** | ・`netlify.toml` の `X-Robots-Tag: noindex, nofollow` 削除および `kairime-whois.netlify.app/*` リダイレクトの `302` → `301`（`https://kairi.me/:splat`）切替<br>・Netlify へ `kairi.me` 独自ドメイン設定・DNS 切替・HTTPS / `?key=` 招待 URL の最終疎通確認 | （主に管理画面・DNS 作業。確認サポートは **Hydrogen（Medium）** で十分） |
