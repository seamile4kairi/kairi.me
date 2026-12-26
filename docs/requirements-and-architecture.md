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

### ① `Topics` DB (`NOTION_TOPICS_DB_ID=be408ea0b69f4e368886ac76748a346c`)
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

### ② `Skills` DB (`NOTION_SKILLS_DB_ID=dba19dd3ad0a483eb482599e0832dc9d`)
- **主要プロパティ**: `Name` (title), `Slug` (rich_text)
- **並び順同期**: Notion API v5 の `views.list` / `views.queries.create` を用い、Notion テーブルビュー上の手動並び順（`企画` → `提案・折衝` → `調査・分析` → `進行管理` → `情報設計` → `体験設計` → `技術設計` → `開発・実装` …）をフィルターボタンおよびカード内タグ順の両方に自動反映している。

### ③ `Organizations` DB (`NOTION_ORGANIZATIONS_DB_ID=5d0fec8872fa43208b824016e15c324c`)
- **主要プロパティ**: `Name` (title), `Slug` (rich_text), `Date` (date), `JobTitle` (rich_text), `Link` (url), `RelatedTopics` (relation)
- **ページ本文ブロック**: `/belongs/[slug]` 上で組織概要・ポジション・取り組み内容として描画。

### ④ `Auth` DB (`NOTION_ACCESS_REQUESTS_DB_ID=434db75d78408052b92dd8afb888fe38`)
- **先行作成済みプロパティ**:
  - `Memo` (title): 申請者メモ / 事前発行先の識別メモ
  - `Status` (status): `Pending`（初期値） / `Approved` / `Revoked`
- ※Step 4 実装時に必要に応じて有効期限（`ExpiresAt`）や通知用プロパティ等を検討・追加する。

---

## 4. データ正規化と画像処理パイプライン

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
     - 認証後用の実画像: 公開外の `.cache/private-thumbs/<id>.webp` に保存（Step 4 で保護配信予定）。
   - **カバー未設定 / 取得失敗時フォールバック**: `src/assets/no-image.svg`（将来 `src/assets/no-image.png` を配置すればそちらが自動優先）から `/thumbs/no-image.webp` を生成して適用。
   - **非公開テキスト・本文マニフェスト**: 公開外の `.cache/private-topics.json` に出力。

---

## 5. デプロイ・リビルド運用要件（Step 5 で本番接続）

- **リポジトリ更新時（自動）**: GitHub の `main` ブランチへのマージ／更新（またはタグ付与）で Netlify が自動ビルド＆デプロイ。
- **Notion コンテンツ更新時（手動・任意タイミング）**: 執筆途中の自動公開を防ぐため自動連動は行わず、以下の手動トリガーを設ける：
  1. Notion `kairi.me` ページ上の「サイト更新」ボタン押下 → Netlify Build Hook URL へ POST
  2. GitHub Actions の `workflow_dispatch`（手動実行） → Netlify Build Hook URL へ POST
