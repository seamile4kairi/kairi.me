# 要件定義・アーキテクチャ仕様書

本ドキュメントは `kairi.me` の確定済み要件、ルーティング・情報設計（IA）、Notion データベース連携仕様、および画像処理・デプロイ構成をまとめた技術仕様書です。

---

## 1. サイトコンセプトと全体構成

- **目的**: 川﨑 海里（Web ディレクター / UX デザイナー / テクニカルディレクター / フロントエンドエンジニア）のキャリア・制作実績を時系列タイムラインと所属組織の2軸で立体的に紹介するポートフォリオサイト。
- **トーン＆マナー**: デジタル庁デザインシステム（DADS）の堅牢なアクセシビリティ・設計思想をベースにしつつ、職務経歴書のような「お堅さ」を抜いた独自のトーンへカスタムする（ビジュアル調整は Step 5 で実施）。

---

## 2. URL ルーティングと情報設計（IA）

ドメイン `kairi.me` を主語に見立てたパス設計を採用している。

| パス | ファイル | 概要・遷移ルール |
| :--- | :--- | :--- |
| `/` | `src/pages/index.astro` | トップページ。時系列降順の `Topics` タイムラインと絞り込みフィルター（`表示: 注目 / すべて`［初期値: `注目`］＋ `担当領域`［リセット機能付き］）を掲出。 |
| `/topic/[id]` | `src/pages/topic/[id].astro` | `Topics` のうち `Type: Work` の詳細ページ（`id` はハイフン除去小文字の Notion Page ID）。公開案件は実情報と Notion 本文ブロックを表示し、非公開案件の未認証アクセス時はマスク情報＋閲覧申請ゲートを表示する。`当時の所属` から `/belongs/[slug]` へリンク。 |
| `/belongs/[slug]` | `src/pages/belongs/[slug].astro` | 所属組織（`Organizations`）の詳細ページ（`slug` は `Organizations` DB の `Slug` プロパティ）。在籍期間・ポジション・公式サイト URL・Notion 本文ブロック・その組織で手がけた `Work` 一覧を表示する。公開対象 `Topics` から `Belongs` 参照されている組織を対象に生成。 |
| `/404` | `src/pages/404.astro` | 404 エラーページ。 |

### カード・行ごとのクリック挙動（タッパブル要素のネスト回避）
- **`TimelineWorkCard.svelte` (`Type: Work`)**:
  - `isLocked === false`（公開案件／認証解除後）: カード全体クリックで `/topic/[id]` へ遷移。
  - `isLocked === true`（未認証の非公開案件）: カード全体クリックで閲覧申請モーダル（`AuthRequestDialog.svelte`）を表示。
  - ※カード内に別リンク（所属組織リンク等）はネストさせず、単一のアクション領域とする。
- **`TimelineEventItem.svelte` (`Type: Event`)**:
  - タイトル内のインライン外部リンクは出力せずプレーンテキスト（`displayTitle`）として表示。
  - `Belongs` が設定されている `Event`（入退社等）は、アイテム全体のクリックで該当の `/belongs/[slug]` へ遷移。
  - `Belongs` が未設定の `Event`（転居・資格取得等）はリンクなしのシンプルなイベント行として表示。

---

## 3. Notion データベース構成（`kairi.me` ワークスペース）

各 DB は Notion インテグレーション `kairi.me` に個別接続されている。

### ① `Topics` DB（環境変数 `NOTION_TOPICS_DB_ID` で指定）
- **掲出対象条件**: `Status` が **`公開中`** または **`更新予定`** のみ（`下書き`・`準備完了`・`公開終了` は除外）。
- **ソート**: `Date` 降順（新しい順）。
- **主要プロパティ**:
  - `Title` (title): 本来のタイトル（`isPrivate: true` の場合、未認証時は非公開）
  - `TitleAlt` (rich_text): 非公開案件の代替タイトル（例: `航空系商社 / 採用情報サイト`）
  - `Type` (select): `Work` | `Event`
  - `Status` (status): `下書き` / `準備完了` / `公開中` / `更新予定` / `公開終了`
  - `Date` (date): 開始日（`start`）および任意の終了日（`end`）
  - `isFeatured` (checkbox): `true` のアイテムが初期フィルター「注目」に表示される
  - `isPrivate` (checkbox): `true` のアイテムは初期ロック対象
  - `Stakeholder` (rich_text): クライアント・関係者名（`isPrivate: true` 時は秘匿）
  - `Belongs` (relation → `Organizations` DB): 当時の所属組織
  - `Roles` (relation → `Skills` DB): 担当領域
  - `Link` (url) / `LinkArchived` (url): 公開サイト URL / Wayback Machine・魚拓等のアーカイブ URL（`isPrivate: true` 時は秘匿）
  - ページ `cover`: `Work` のサムネイル画像ソース
  - ページ `icon`: `Event` のアイコンソース（絵文字 / Notion 標準アイコン SVG / 画像）
  - ページ本文ブロック: `/topic/[id]` の詳細解説本文

### ② `Skills` DB（環境変数 `NOTION_SKILLS_DB_ID` で指定）
- **主要プロパティ**: `Name` (title), `Slug` (rich_text)
- **並び順同期**: Notion API v5 の `views.list` / `views.queries.create` を用い、Notion テーブルビュー上の手動並び順（`企画` → `提案・折衝` → `調査・分析` → `進行管理` → `情報設計` → `体験設計` → `技術設計` → `開発・実装` …）をフィルターボタンおよびカード内タグ順の両方に自動反映している。

### ③ `Organizations` DB（環境変数 `NOTION_ORGANIZATIONS_DB_ID` で指定）
- **主要プロパティ**: `Name` (title), `Slug` (rich_text), `Date` (date), `JobTitle` (rich_text), `Link` (url), `RelatedTopics` (relation)
- **ページ本文ブロック**: `/belongs/[slug]` 上で組織概要・ポジション・取り組み内容として描画。

### ④ `Auth` DB（環境変数 `NOTION_ACCESS_REQUESTS_DB_ID` で指定）
- **プロパティ構成**:
  - `Name` (title): 申請者のお名前・ご所属 / 事前発行先の識別名（※コード側は `type === 'title'` を自動検出）
  - `Status` (status): `Pending`（初期値） / `Approved` / `Revoked`
  - `ExpiresAt` (date): 有効期限。空欄＝無期限、日付のみ＝当日 `23:59:59.999 JST` まで有効、時刻指定あり＝その指定時刻まで有効
  - `InviteURL` (formula): `"https://kairi.me/?key=" + replaceAll(id(), "-", "")`（Notion 上から招待 URL をコピーするための数式）
  - `isRequested` (checkbox): サイトからの一般申請時のみ自動で `true`（事前発行時は `false`）
  - `RequestedTopic` (relation → `Topics` DB 双方向・`Topics` 側列名 `RequestedFrom`): サイト申請時のきっかけとなった非公開案件（サーバー側で非公開 `Topics` ホワイトリスト照合の上で紐づけ）
  - ページ本文ブロック: サイト申請フォームの「備考・ご用件」（任意入力）を段落ブロックとして格納
- **Notion インテグレーション権限要件**:
  - **コンテンツを読み取る（Read content）** と **コンテンツを挿入（Insert content）** のみ ON（`Update content` は不要＝最小権限）。

---

## 4. 認証・保護データ配信アーキテクチャ（Step 4 確定仕様）

### API エンドポイント（すべて `export const prerender = false` / `Cache-Control: private, no-store`）
| パス | メソッド | 役割 |
| :--- | :--- | :--- |
| `/api/auth/unlock` | `POST` | `?key=<AuthページID>` を受け取り、Notion `Auth` DB の親 DB 一致・`Status === 'Approved'`・`ExpiresAt` を検証。承認済みなら HMAC-SHA256 署名付き `HttpOnly` Cookie（`kairi_auth`）を発行し、非公開差分マニフェストを返却。 |
| `/api/auth/session` | `GET` | `kairi_auth` / `kairi_pending` Cookie から認証状態を復元。`kairi_auth` は 5 分経過または `?reverify=1` 時に Notion を再検証し、`Revoked` / 期限切れなら即 Cookie 破棄。`kairi_pending` は承認済みになっていれば自動で `kairi_auth` へ昇格。 |
| `/api/auth/request` | `POST` | 一般訪問者の閲覧申請を受け付け（Honeypot・IP レートリミット付き）、Notion `Auth` DB に `Status: Pending` で起票し `kairi_pending` Cookie を発行。 |
| `/api/auth/logout` | `POST` | `kairi_auth` / `kairi_pending` Cookie を破棄してロック状態へ戻す。 |
| `/api/media/[file]` | `GET` | `kairi_auth` Cookie の署名・有効期限・最終 Notion 検証からの猶予時間（30 分）をステートレス検証し（画像群の同時読込で Notion API レートリミットを踏まない設計）、厳格なファイル名許可パターン（`^(?:block-)?[0-9a-f]{32}\.webp$`）を通過した保護 WebP のみを返却。 |

### 保護データの Netlify 同梱と抽象化（`src/lib/private-store.ts`）
- `astro.config.mjs` の `@astrojs/netlify` アダプター設定で `includeFiles: ['./.cache/private-topics.json', './.cache/private-thumbs/**']`・`excludeFiles: ['./.cache/notion-media/**']` を指定し、保護データのみを SSR Function バンドル（`.netlify/v1/functions/ssr`）へ同梱する（公開 `dist/` には一切出力されない）。
- 読み出し窓口は `src/lib/private-store.ts` に閉じ込めており、将来 Netlify Blobs 等へ移行する場合もこの 1 ファイルのみの差し替えで対応可能。

### 運用・デプロイ上の必須留意点（`AUTH_SESSION_SECRET`）
- サーバー側 Cookie 署名鍵として環境変数 `AUTH_SESSION_SECRET`（32 バイト以上のランダム hex 等、`openssl rand -hex 32` で生成）が必須。
- **本番設定**: Netlify 管理画面の環境変数に `NOTION_TOKEN` 等とあわせて設定すること（`Functions` スコープ必須、`PUBLIC_` プレフィックス厳禁、`netlify.toml` に直書き禁止）。
- **鍵ローテーション時の挙動**: 本番稼働中に `AUTH_SESSION_SECRET` を変更すると、それ以前に発行された全訪問者のセッション Cookie が無効化される（事前発行 URL を再度開けば即座に新セッションが再発行される）。

### 申請完了後の案内・SNS DM 窓口（PII ゼロ方針）
- メールアドレスは一切預からず、申請完了モーダルには ① 別端末用の控えリンク（`https://kairi.me/?key=<id>`・コピーボタン付き）、② 同一ブラウザでの自動再確認案内、③ お急ぎ・承認連絡希望向けの SNS 窓口（X: `https://x.com/seamile` / Facebook Messenger: `https://m.me/seamile` / Instagram: `https://ig.me/m/seamile`）を掲出する。

---

## 5. データ正規化と画像処理パイプライン

### 共通 `TopicItem` 型 (`src/types/topic.ts`)
`isPrivate: false` と `isPrivate: true` をフロントエンド UI 上で同一コンポーネント・同一プロパティ構造で扱えるよう正規化している。`isLocked: true` の間は `displayTitle` に `TitleAlt`、`thumbnailUrl` にマスク画像が入り、機密フィールド（`stakeholder`, `link`, `linkArchived`）はオブジェクト自体に含まれない。

### 画像最適化・マスク生成 (`src/lib/images.ts`)
1. **リポジトリ内静的画像 (`src/assets/`)**:
   - `astro.config.mjs` で `imageCDN: false` と `sharp` サービスを指定しており、`<Image />` で読み込んだ PNG/JPG 等はビルド時に自動で `.webp` へ変換・圧縮される。
2. **Notion カバー画像・本文内画像**:
   - 取得生データを `.cache/notion-media/` にキャッシュし、Notion S3 署名付き URL（1時間失効）の影響を排除。
   - **公開 `Work` カバー**: `800x450` `.webp` に圧縮し `public/thumbs/<id>.webp` へ出力。
   - **非公開 `Work` カバー**:
     - 公開用マスク画像: 一度 `40x23px` に縮小して文字・細部ロゴを不可逆的に潰したうえで `800x450` 拡大＋`blur(14)` をかけた `public/thumbs/<id>-masked.webp` を出力。UI 上では通常時 CSS `grayscale(100%)` でブランドカラー連想を抑え、`:hover` / `:focus-within` 時のみ淡く色味を覗かせる。
     - 認証後用の実画像: 公開外の `.cache/private-thumbs/<id>.webp` に保存（Step 4 で実装済み、`/api/media/[file]` 経由で保護配信）。
   - **カバー未設定 / 取得失敗時フォールバック**: `src/assets/no-image.svg`（将来 `src/assets/no-image.png` を配置すればそちらが自動優先）から `/thumbs/no-image.webp` を生成して適用。
   - **非公開テキスト・本文マニフェスト**: 公開外の `.cache/private-topics.json` に出力。

---

## 6. デプロイ・リビルド運用要件（Step 5-C 構築済み）

- **仮公開サイト**: `kairime-whois`（`https://kairime-whois.netlify.app`）。本公開（`kairi.me` 独自ドメイン切替）までは `netlify.toml` で ① `[[headers]]` による `X-Robots-Tag: noindex, nofollow`、② `[[redirects]]` による `https://kairime-whois.netlify.app/*` → `https://kairi.me/`（`status = 302`, `force = true`）を設定し、PR の Deploy Preview（`deploy-preview-<N>--kairime-whois.netlify.app`）および `main--kairime-whois.netlify.app` / パーマリンクのみ確認できる構成とする。本公開時に ① を削除し、② を `status = 301`・`to = "https://kairi.me/:splat"` へ変更する。
- **リポジトリ更新時（自動）**: GitHub の `main` ブランチへのマージで Netlify が自動ビルド＆デプロイ。PR ごとに Deploy Preview を自動生成（公開リポジトリのため `Untrusted deploys policy: Require approval` を設定）。
- **Notion コンテンツ更新時（手動・任意タイミング）**: 執筆途中の自動公開を防ぐため自動連動は行わず、以下の手動トリガーを用いる：
  1. **主導線**: GitHub Actions `.github/workflows/rebuild.yml`（`workflow_dispatch` 手動実行）→ GitHub Actions Secrets `NETLIFY_BUILD_HOOK_URL` へ POST
  2. **将来拡張（任意）**: Notion のボタン「Webhook を送信」は有料プラン（Plus 以上）限定のため、現行 Personal プランでは未接続（将来アップグレード時は Build Hook へ直接接続可能）
