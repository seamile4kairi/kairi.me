# 開発ロードマップ・引き継ぎガイド（CLI → デスクトップ版 Antigravity）

最終更新: Step 4 完了時点（作業ブランチ: `init`）

---

## 1. 現在の進捗サマリー

| ステップ | 状態 | 内容 |
| :--- | :--- | :--- |
| **Step 1** | **完了** | Astro 7 + Svelte 5 + `@astrojs/netlify` + `sharp` + `@digital-go-jp/design-tokens`（素の DADS）基盤構築、ローカル静的画像の自動 `.webp` 変換設定 |
| **Step 2** | **完了** | Notion API（`Topics` / `Skills` ビュー順同期 / `Organizations`）取得パイプライン、カバー画像の WebP 圧縮＆非公開ブラー生成、タイムライン＆フィルター UI（`表示: 注目 / すべて`・`担当領域`＋リセット） |
| **Step 3** | **完了** | Notion 本文ブロック HTML レンダラー、`Work` 詳細ページ（`/topic/[id]`）、所属組織詳細ページ（`/belongs/[slug]`）、`Belongs` 付き `Event` 行からの `/belongs/[slug]` 全体リンク導線 |
| **Step 4** | **完了** | Notion `Auth` DB 連動の承認制認証（HMAC-SHA256 署名付き `HttpOnly` Cookie）・`?key=` 即時アンロック＆URL除去・`ExpiresAt` 時間指定/JST23:59判定・保護画像配信 `/api/media/[file]`・`includeFiles` SSRバンドル同梱・閲覧申請モーダル＆SNS DM案内 |
| **Step 5** | **未着手** | DADS ベースからの独自トーンへのデザインカスタム、Figma ⇄ コード往復による新規セクション／機能 UI 追加、Netlify 本番デプロイ＆手動リビルド導線整備 |

---

## 2. 次に着手する Step 4（認証・アンロック機能）の引き継ぎ事項

Step 4 着手時は、いきなり実装に入らず以下の検討事項を川﨑さんとすり合わせてから設計を確定させること。

### ① アンロックの2つの利用経路（確定要件）
1. **採用応募・面接向けの「事前発行パラメータ付き URL」（即時アンロック）**
   - 応募書類や面談案内で予め `https://kairi.me/?key=<トークン>` を共有し、先方がアクセスした瞬間に申請操作なしで全 `isPrivate: true` アイテム（実タイトル・実サムネイル・クライアント名・リンク・詳細本文）が開示された状態で表示される仕様。
   - アクセス検証後は `localStorage`（または HttpOnly Cookie）に状態を保持し、`history.replaceState` でアドレスバーから `?key=...` を除去する（画面共有や URL コピー時の意図せぬ流出防止）。
2. **一般訪問者による「サイト上からの閲覧申請 → Notion 承認」**
   - 未認証状態でロックされた `Work` カードや `/topic/[id]` の申請ボタンを押下 → `AuthRequestDialog.svelte` からメモ（御社名・お名前・ご用件等）を送信 → Notion `Auth` DB に `Status: Pending` でレコード作成 → 川﨑さんが Notion 上で `Approved` に変更すると全件アンロック可能になる。

### ② トークン設計案：Notion `Auth` DB ページの `id` をそのままキーに利用する案
- **背景・メリット**:
  - Notion のページ `id` は十分なランダムビット（約 48〜122 bit）を持っており、オンライン API に対する総当たり推測は現実的に不可能。
  - `id` をそのまま `<トークン>` として採用すれば、事前発行時に CLI 等を使わずとも **Notion 上で `Auth` DB（`Approved` 列）にカードを1枚追加するだけで発行が完了**する。さらに Notion 側で数式（Formula）プロパティ `"https://kairi.me/?key=" + id()` を作っておけば、Notion 上から招待 URL をワンクリックでコピーできる。
- **実装時に必須となるサーバー側ガード**:
  - `/api/auth/unlock` 等で `notion.pages.retrieve({ page_id: key })` を検証する際、**「取得できたページの親 DB（`parent.data_source_id` / `parent.database_id`）が間違いなく `Auth` DB であること」** を必ず検証すること（公開されている `Topics` や `Organizations` のページ ID を `?key=` に流用されても絶対に通さないため）。
  - あわせて `Status === 'Approved'` であること、`ExpiresAt`（日付プロパティを追加する場合）が空欄または当日（23:59 JST）以内であることを検証し、簡易レートリミットを設ける。

### ③ 通知手段の再検討（メール通知は仕様から削除済み）
- **方針変更**: 個人情報（メールアドレス）を一切預からない方針を徹底するため、当初案にあった **メールによる申請・承認通知（Resend / `NotifyEmail`）は仕様から削除**した。
- **Step 4 開始時に比較・決定する代替案**:
  1. **ブラウザ通知（Web Push API）**: 申請モーダル送信時（または申請直後）にブラウザ通知の許可をユーザーへ促し、匿名 `PushSubscription` JSON を `Auth` DB に記録して承認時にプッシュ通知を送る。
  2. **SNS DM 等の案内併用**: ブラウザ通知を許可しない環境や確実な連絡手段として、申請完了画面で控え用リンク（`?key=<id>`）を提示しつつ、急ぎの場合や通知希望の場合は X（旧 Twitter）や Instagram 等の DM へ連絡を促す案内を出す。
- **Notion `Auth` DB のプロパティ追加**:
  - 現在 `Auth` DB（`434db75d78408052b92dd8afb888fe38`）には `Memo`（タイトル）と `Status`（`Pending` / `Approved` / `Revoked`）のみ作成済み。上記②・③の仕様を確定させた段階で、必要なプロパティ（`ExpiresAt`、招待 URL 用 Formula、Web Push を採用する場合の `PushSubscription` 等）を追加する。

### ④ 保護データの配信方式（Netlify 対応）
- 現在ビルド時に `.cache/private-topics.json` と `.cache/private-thumbs/<id>.webp` へ非公開データを出力している。
- Netlify 本番環境では静的ビルド時のローカル `.cache/` ディレクトリはそのままでは Netlify Functions のランタイムに含まれないため、Step 4 で以下のいずれかに接続する：
  - ビルド時に Netlify Blobs（またはサーバーバンドル同梱データ `includeFiles`）へ保護マニフェスト・保護サムネイルを格納し、認証済みリクエストに対して `/api/auth/unlock` および `/api/media/[file]` から高速配信する。

---

## 3. Step 5（デザインカスタム・Figma 連携・本番公開）の引き継ぎ事項

Step 4 完了後、まず `init` → `main` への PR・マージを行い、以降はタスクごとのトピックブランチで進める想定。

1. **Figma ⇄ コード連携によるデザイン拡張・トーン調整**:
   - 実装済み画面を Figma デザインレイヤーとして取り込み（`generate_figma_design` / `html_to_figma`）、DADS の「お堅さ」を和らげる配色・角丸・余白カスタムや、**まだプロンプトに含めていない新規セクション（自己紹介・スキルサマリー等）・要素・機能 UI** を Figma 上で視覚的にデザインする。
   - Figma MCP（`get_design_context` / `get_comments` 等）経由で差分と補足コメントを読み取り、Astro / Svelte コードへ反映する。
2. **共通フォールバック画像の差し替え**:
   - Figma 上で作成した `NO IMAGE` プレースホルダー画像を `src/assets/no-image.png` として配置すれば、`src/lib/images.ts` が優先的に読み込んで `/thumbs/no-image.webp` を自動更新する仕組みになっている。
3. **Netlify デプロイ ＆ 手動リビルド導線の構築**:
   - Netlify プロジェクト連携・環境変数設定（`NOTION_TOKEN` 等）。
   - Netlify Build Hook URL を発行し、Notion `kairi.me` ページ上の更新ボタンおよび `.github/workflows/` の手動実行 Action（`workflow_dispatch`）を設定する。
