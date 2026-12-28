# デザインルール・Figma 連携ガイドライン

本ドキュメントは `kairi.me` における Figma と実装コード（Astro 7 / Svelte 5 / DADS トークン）の同期規約、デザイントークン構造、コンポーネント運用方針、および Step 5-B 以降のデザイン刷新に向けた設計ルールを定義します。

---

## 1. Figma ファイル構成と運用方針

### 1.1 対象ファイル（非公開運用）

- **チーム**: `kairi.me`
- **ファイル名**: `KairiMe_Portfolio`
- **File Key**: `59UTKVk2VVgtjcZCVe5EHI`
- **URL**: `https://www.figma.com/design/59UTKVk2VVgtjcZCVe5EHI`

### 1.2 ページ構成（Starter プラン上限 3 ページ準拠）

Figma Starter（無料）プランの 1 ファイル上限（3 ページ）に収めつつ、トークン・コンポーネント・画面の責務を分離しています。

| ページ名 | 役割・格納物 |
| :--- | :--- |
| **`01 Cover & Foundations`** | ファイル表紙カード（`00 Cover`）およびトークン見本シート（Semantic カラー 34 種・タイポグラフィ 13 種・角丸 5 種・Elevation 3 種）。Step 5-B-1 で配色を調整した結果を一覧で目視確認する基準シート。 |
| **`02 Components`** | 実装コンポーネントと 1:1 対応する再利用コンポーネント／Variant セット（UI 12 種＋Material Symbols アイコン 4 種）。すべての色・枠線・角丸・余白をローカル Variables へ紐づけ済み。 |
| **`03 Screens`** | `02 Components` のインスタンスで構成した実装済み 4 画面（状態別 5 フレーム）のベース取り込み。上段に **Desktop `1440px`**、下段に **Mobile `320px`** の計 10 フレームを配置。 |

### 1.3 Figma プラン運用と切替基準

- **Step 5-A 時点（Starter 無料プランで検証済み）**:
  - 新規ファイル作成（`create_new_file`）、3 ページ構成、Variables 3 コレクション（各 1 Mode・計 90 変数）の登録および値更新（`setValueForMode`）、Text/Effect Styles 作成、コンポーネント＆全 10 画面生成まで Starter プランで完走できることを確認済み。
- **Professional プラン（Full シート・月払い）への切替目安**:
  1. Step 5-B の往復設計で **MCP 呼び出しレート制限** に達したタイミング
  2. ページを 4 ページ以上へ分割したい、または **チームライブラリ公開** や **複数 Variable Modes** が必要になったタイミング
- **Google Workspace 管理メモ**:
  - `kairi.me`（Google Workspace）環境では、Gemini Admin Console の `MCP サーバー > 許可されるサーバー構成` に 1 件でも個別サーバーを定義するとホワイトリストモードとなり、プラグイン登録名（`figma_figma` 等）と不一致のサーバーが `disabled by admin` で遮断される。個人ドメイン運用では同欄を空（制限なし）またはプラグイン実サーバー名に一致させて運用する。

---

## 2. レイアウト・グリッド・ビューポート基準

- **ベースグリッド**: **8px の倍数**を基本単位とする（`8 / 16 / 24 / 32 / 40 / 64`）。タグ内側や細い区切り等の微調整のみ `4 / 6 / 10 / 12px` を許容する。
- **基準ビューポート幅（`03 Screens` 採用値）**:
  - **Desktop**: **`1440px`**（8 × 180）。実装のコンテナ最大幅は `.dads-container` = `1024px`（`64rem`）、`/belongs/[slug]` = `896px`（`56rem`）、`/topic/[id]` = `768px`（`48rem`）、`AuthRequestDialog` = `576px`（`36rem`）。
  - **Mobile**: **`320px`**（8 × 40）。WCAG 2.1 / 2.2 達成基準 1.4.10（Reflow）の最小基準幅を兼ねており、左右余白 `16px × 2` を差し引いた内部幅 `288px` で横スクロール・要素クリップが発生しないことを必須条件とする。

---

## 3. デザイントークン階層（Light Mode 単体）

- **テーマ方針**: **ライトモード単体**（ダークモード非対応・Variable Modes 不要）。
- **基準パッケージ**: `@digital-go-jp/design-tokens` v2.1.0（[src/styles/dads-base.css](../src/styles/dads-base.css) で読み込み）。
- **全変数ルール**:
  - `scopes` は必ず役割単位で明示指定し、`ALL_SCOPES` を使用しない。
  - `WEB` Code Syntax は必ず `var(--...)` 形式で付与する。
  - UI コンポーネント・画面ノードに生の HEX カラーを直書きせず、必ず **`Semantic`** および **`Layout & Radius`** 変数をバインドする。

### 3.1 Collection 1: `Primitives`（Mode: `Value` / `scopes: []` / 36 変数）

UI ピッカーから直接選択されない基礎パレット層。DADS v2.1.0 の実使用色のみを登録。

| グループ | 登録トークン（代表例） | CSS 変数（WEB Syntax） |
| :--- | :--- | :--- |
| `color/neutral/*` | `white`, `black`, `solid-gray/50`〜`900`（`420`, `536` 含む）, `opacity-gray/600`, `800` | `var(--color-neutral-*)` |
| `color/blue/*` | `50`, `100`, `200`, `600`, `800`, `900`, `1000` | `var(--color-primitive-blue-*)` |
| `color/green/*` | `50`, `600`, `800`, `900`, `1000` | `var(--color-primitive-green-*)` |
| `color/red/*` | `50`, `800`, `900` | `var(--color-primitive-red-*)` |
| `color/yellow/*` | `50`, `300`, `700`, `900` | `var(--color-primitive-yellow-*)` |
| `color/magenta/*` | `900` | `var(--color-primitive-magenta-900)` |

### 3.2 Collection 2: `Semantic`（Mode: `Light` / 34 変数 / すべて `Primitives` への Alias）

**Step 5-B-1（独自トーン・目に優しいライト配色への調整）では、この `Semantic` 層の Alias 先（または新規追加する調整済み Primitive）を差し替えることで全コンポーネント・全画面へ一括反映します。**

| カテゴリ | トークン名 | Step 5-A 初期 Alias（素の DADS） | 主な用途・Scopes |
| :--- | :--- | :--- | :--- |
| **Background** | `color/bg/canvas` | `color/neutral/white` | ページ全体背景（`FRAME_FILL`, `SHAPE_FILL`） |
| | `color/bg/surface` | `color/neutral/white` | カード・ヘッダー・モーダル面 |
| | `color/bg/subtle` | `color/neutral/solid-gray/50` | フィルター枠・Event 行・フッター・タグ・コールアウト |
| | `color/bg/muted` | `color/neutral/solid-gray/100` | サムネイル背景・ホバー面 |
| | `color/bg/code` | `color/neutral/solid-gray/900` | コードブロック背景（`pre`） |
| | `color/bg/badge-dark` | `color/neutral/solid-gray/800` | 限定公開バッジ |
| | `color/bg/pill-overlay` | `color/neutral/opacity-gray/800` | サムネイル上「限定公開」ピル |
| | `color/bg/backdrop` | `color/neutral/opacity-gray/600` | `<dialog>::backdrop` |
| **Text** | `color/text/primary` | `color/neutral/solid-gray/900` | 見出し・強調ラベル（`TEXT_FILL`） |
| | `color/text/body` | `color/neutral/solid-gray/800` | 本文テキスト |
| | `color/text/secondary` | `color/neutral/solid-gray/700` | 補助説明・引用・タグ文字 |
| | `color/text/muted` | `color/neutral/solid-gray/600` | 日付・注釈・フッター |
| | `color/text/disabled` | `color/neutral/solid-gray/420` | 無効状態（リセットボタン等） |
| | `color/text/inverse` | `color/neutral/white` | 濃色ボタン・バッジ上テキスト |
| **Border** | `color/border/subtle` | `color/neutral/solid-gray/100` | Event 行枠・サムネ区切り線（`STROKE_COLOR`） |
| | `color/border/default` | `color/neutral/solid-gray/200` | カード・ヘッダー・テーブル・区切り線 |
| | `color/border/strong` | `color/neutral/solid-gray/300` | モーダル枠・チップ枠・ロックゲート枠 |
| | `color/border/input` | `color/neutral/solid-gray/600` | 入力フォーム枠（`input`, `textarea`） |
| | `color/border/input-readonly` | `color/neutral/solid-gray/500` | 控え URL 枠・通知閉じるボタン枠 |
| **Accent / Link** | `color/accent/primary` | `color/blue/900` (`--color-key-900`) | 主要ボタン・選択チップ・リンク |
| | `color/accent/primary-hover` | `color/blue/1000` (`--color-key-1000`) | ホバー時の主要アクション |
| | `color/accent/primary-subtle` | `color/blue/50` (`--color-key-50`) | Secondary ボタン・チップのホバー背景 |
| | `color/accent/border` | `color/blue/800` (`--color-key-800`) | カード hover 枠・タイムラインドット |
| | `color/link/visited` | `color/magenta/900` | 訪問済みリンク |
| **Focus** | `color/focus/outline` / `halo` | `neutral/black` / `yellow/300` | DADS 準拠フォーカスリング（黒枠＋黄ハロー） |
| **Status** | `color/status/success-*` | `green/50`, `800`, `1000` | 承認済みピル・成功トースト |
| | `color/status/warning-*` | `yellow/50`, `700` | 承認待ちピル・再確認ステータス |
| | `color/status/error-*` | `red/50`, `800` | バリデーションエラー・エラートースト |

### 3.3 Collection 3: `Layout & Radius`（Mode: `Value` / 20 変数）

- **角丸（`CORNER_RADIUS`）**: `radius/4`, `radius/6`, `radius/8`, `radius/12`, `radius/full`（DADS `--border-radius-*` に 1:1 対応）
- **余白（`GAP`）**: `spacing/4`, `6`, `8`, `10`, `12`, `16`, `20`, `24`, `32`, `40`, `64`
- **コンテナ幅（`WIDTH_HEIGHT`）**: `container/default`（1024）, `container/belongs`（896）, `container/detail`（768）, `container/dialog`（576）

### 3.4 Text Styles & Effect Styles

- **Text Styles（13 種）**:
  - 和欧本文・見出し: `Noto Sans JP`（`Regular` 400 / `Bold` 700）— `Heading/H1 Desktop (36px/140%)`, `Heading/H1 Mobile (28px/140%)`, `Heading/H2 (24px/140%)`, `Heading/H3 (20px/140%)`, `Heading/Card Title (18px/150%)`, `Body/Lead (18px/170%)`, `Body/Regular (16px/170%)`, `Body/Bold (16px/150%)`, `Body/Prose (16px/175%)`, `UI/Small Regular (14px/150%)`, `UI/Small Bold (14px/130%)`
  - 等幅: Figma 上では `Noto Sans Mono` 未搭載のため **`Roboto Mono`**（`Mono/Year Heading (22px Bold/130%)`, `Mono/Code (14px Regular/160%)`）で代替。実装 CSS 側は引き続き DADS の `var(--font-family-mono)` を使用する。
- **Effect Styles（3 種）**: DADS 定義の 2 層ドロップシャドウをそのまま登録 — `Elevation/1`（カード hover）、`Elevation/3`（通知トースト）、`Elevation/4`（閲覧申請モーダル）。

### 3.5 Step 5-B-1 での CSS 反映手順（予定）

Step 5-A では既存 CSS（[src/styles/dads-base.css](../src/styles/dads-base.css) 等）を変更しません。Step 5-B-1 では以下の順で Figma → コードへ反映します。

1. Figma `01 Cover & Foundations` の `Semantic` コレクション（必要に応じて `Primitives` へソフトなライト階調を追加）を調整し、`03 Screens` 全 10 フレームでコントラスト比（WCAG AA 4.5:1 以上）と雰囲気を確認する。
2. コード側に `src/styles/custom-tokens.css`（仮称）を追加し、`dads-base.css` の後段で Semantic 変数（または DADS 変数上書きレイヤー）を定義して各コンポーネントへ適用する。

---

## 4. コンポーネント対応表とマークアップ・a11y 規約

### 4.1 Figma コンポーネント ↔ コード対応表

| Figma コンポーネント（`02 Components`） | Variants / 構造 | 対応コード |
| :--- | :--- | :--- |
| `Button` | `Variant=Primary \| Secondary \| Primary Hover` | `.dads-button`, `.dads-button--secondary`（[dads-base.css](../src/styles/dads-base.css)） |
| `FilterChip` | `State=Default \| Selected` | `.filter-chip`（[TopicsTimeline.svelte](../src/components/TopicsTimeline.svelte)） |
| `RoleTag` | 単一コンポーネント | `.work-card__role-tag`, `.role-tags__item` |
| `StatusBadge` | `Tone=Locked \| Unlocked \| Pending` | `.topic-detail__badge--*`, `.event-item__lock-badge` |
| `AuthStatusPill` | `Status=Approved \| Pending` | `.auth-pill--*`（[AuthStatusBar.svelte](../src/components/AuthStatusBar.svelte)） |
| `AuthNoticeToast` | `Tone=Success \| Error` | `.auth-notice--*`（[AuthStatusBar.svelte](../src/components/AuthStatusBar.svelte)） |
| `SiteHeader` | `Viewport=Desktop \| Mobile` | `.site-header`（[BaseLayout.astro](../src/layouts/BaseLayout.astro)） |
| `SiteFooter` | `Viewport=Desktop \| Mobile` | `.site-footer`（[BaseLayout.astro](../src/layouts/BaseLayout.astro)） |
| `TimelineWorkCard` | `State=Public \| Locked` × `Viewport=Desktop \| Mobile` | [TimelineWorkCard.svelte](../src/components/TimelineWorkCard.svelte) |
| `TimelineEventItem` | `Kind=BelongsLink \| Plain`（Material Symbols アイコン差し替え対応） | [TimelineEventItem.svelte](../src/components/TimelineEventItem.svelte) |
| `TimelineDot` | 単一コンポーネント（タイムライン縦線上の `12px` ノードドット） | `.year-section__item::before`（[TopicsTimeline.svelte](../src/components/TopicsTimeline.svelte)） |
| `MetaRow` | `Viewport=Desktop \| Mobile` | `.meta-dl__row`, `.belongs-meta__row` |
| `Icon/*`（Material Symbols） | `Icon/Business`, `Icon/Award`, `Icon/Event`, `Icon/Lock`（`INSTANCE_SWAP` 用） | Notion `page.icon` / インライン SVG（DADS 準拠 Material Symbols） |

※ 閲覧申請モーダル（[AuthRequestDialog.svelte](../src/components/AuthRequestDialog.svelte)）は `Button` や入力要素を組み合わせた複合ビューのため、Step 5-A 時点では `02 Components` ではなく `03 Screens` 上の画面フレーム（申請フォーム／申請完了の 2 状態）として配置している。

- **アイコン運用方針（Material Symbols）**: DADS の標準アイコンセットである **Material Symbols** を基本とし、Figma 側では `02 Components` に単一コンポーネント（`Icon/*`）として登録して `INSTANCE_SWAP` で差し替える（アイコンごとに Variant を増やさない）。実装側の Event 行アイコンは Notion の `page.icon`（絵文字 / Notion 標準アイコン / 画像）を優先描画し、未設定時のフォールバックやサイト内 UI アイコン（鍵アイコン等）に Material Symbols を用いる。今後アイコンを増やす際は、Google Fonts（Material Symbols）または公式 Figma プラグインからインポートし、`Icon/<Name>` 命名＋Semantic 変数バインドで統一する。

### 4.2 実装時に厳守すべき UI / a11y 制約（Figma 変更時のチェックリスト）

- **インタラクティブ要素のネスト禁止**: カードや Event 行全体をクリック可能にする場合は Stretched Link パターンを維持し、カード内に別リンク・別ボタンを入れ子にしない。
- **OS テキスト拡大の尊重**: `<meta name="text-scale" content="scale" />` を維持し、`:root` / `html` に固定 `font-size` を指定しない（サイズ指定は `rem`、行間は単位なし）。
- **フォーカス可視性**: DADS 準拠の `:focus-visible`（黒枠＋黄ハロー）を維持し、独自配色へ変更してもコントラストを確保する。
- **ネイティブ `<dialog>` とタップ領域**: モーダルは `<dialog>`（`.showModal()`）を使用し、主要ボタン・フォーム入力は最小高さ `48px`（`3rem`）、フィルターチップは `36px`（`2.25rem`）以上を保つ。
- **日付フォーマット**: `YYYY-MM-DD` 形式とし、期間連結は `<i aria-label="から">~</i>` を使用する。

---

## 5. 非公開案件（`isPrivate: true`）の機密情報分離ルール

- **Figma ファイル内**: `KairiMe_Portfolio` は非公開チーム配下のため、デザイン検討上の機密情報配置自体は許容される。ただし Step 5-A で取り込んだベース画面は、将来の誤共有リスクも抑えるため **公開情報・匿名サンプル（`TitleAlt` 形式）** で構成している。
- **公開リポジトリ側（厳守）**: `AGENTS.md` Section 3 に従い、本ドキュメント・コード・PR 本文・スクリーンショット・コミットログには **非公開案件の実案件名・クライアント名・URL・実画像を一切含めない**。

---

## 6. Code Connect（`.figma.ts` 等）の扱いと推奨導入タイミング

Step 5-A では **Code Connect ファイルの導入をスコープ外（別タスク）** としています。

### 6.1 Step 5-A で見送った理由

1. **開発者・運用者にとっての二重メンテ負荷**: Step 5-B-1（トークン刷新）および Step 5-B-2（既存画面 UI ブラッシュアップ）では、コンポーネントの Variant 軸や Props・レイアウト構造がまだ大きく変化する見込みであり、現時点で `.figma.ts` を記述すると改修のたびにマッピング定義が陳腐化するため。
2. **Svelte 5 向け構成とプラン前提**: Code Connect の CLI 公開・連携を最大限活かすには、コンポーネント API の安定と（必要に応じた）Figma ライブラリ公開体制が整っている段階が望ましいため。

### 6.2 推奨する導入タイミングと対象範囲

- **ベストタイミング**: **Step 5-B-2（既存画面 UI ブラッシュアップ）完了後 〜 Step 5-B-3（新規セクション追加）着手前**
  - この時点で既存コンポーネントの見た目・Variant・Props が固まり、かつ Step 5-B-3 以降で新規セクションや継続改修を行う際に `get_design_context` から実装コンポーネントを直接参照できるメリットが生まれる。
- **初期導入の推奨対象（最小 4〜5 コンポーネント）**:
  - `02 Components` 登録済みの主要 4 種（`Button`, `FilterChip`, `TimelineWorkCard`, `TimelineEventItem`）から段階導入する。なお `AuthRequestDialog` は現在 `03 Screens` 上の画面フレーム構成のため、Step 5-B-2 完了後のコンポーネント化要否とあわせて対象に含めるか判断する（Svelte 5 向けマッピング方式および Figma プラン要件も同時期に確認）。
