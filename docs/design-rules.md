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
- **Step 5-B-1 時点の運用状況**:
  - コード側（`src/styles/custom-tokens.css`）の独自トークン確定後の Figma 反映フェーズで、Starter 無料プランの **MCP 呼び出しレート制限（`mcp_rate_limit_paywall`）** に到達。
  - **決定方針**: Step 5-B-1 はコード・ドキュメントを正として先行完了し、**Step 5-B-2 冒頭で Figma Professional プラン（Full シート・月払い）へ切替 → 5-B-1 確定トークン／スタイルの Figma 一括同期＆`03 Screens` 全 10 画面の WCAG AA 検証** を最初のタスクとして実施する（なお `DM Sans`・`Zen Kaku Gothic New` 全 4 ウェイトが Figma 標準ロード可能であることは 5-B-1 で検証済み）。
- **Professional プラン（Full シート・月払い）への切替目安（確定）**:
  1. Step 5-B の往復設計で **MCP 呼び出しレート制限** に達したタイミング（← 5-B-1 で到達済みのため 5-B-2 冒頭で切替）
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

### 3.2 Collection 2: `Semantic`（Mode: `Light` / 38 変数 / Step 5-B-1 確定値）

**Step 5-B-1 で独自トーン（コンセプト：「淡い生成り紙面 × 墨黒 × ベロ藍［葛飾北斎『富嶽三十六景 登戸浦』由来の深い紺］」）の確定値をコード側 [src/styles/custom-tokens.css](../src/styles/custom-tokens.css) へ導入済みです。**  
DADS の Primitive 変数（`--color-neutral-white` 等）は上書きせず、下記 Semantic CSS 変数と Figma `Semantic` コレクションを 1:1 対応させます（Figma 側への反映・`Primitives` 追加は Step 5-B-2 冒頭で一括同期予定。Step 5-A の 34 変数に加え、`color/action/primary*` 3 変数と `color/status/warning-text` 1 変数の計 4 変数を追加）。

> すべての文字色・背景色の組み合わせは WCAG 2.1 AA（文字 4.5:1 以上、入力・UI 境界 3.0:1 以上）を算出検証済み。

| カテゴリ | Figma Semantic トークン名 | CSS 変数（[custom-tokens.css](../src/styles/custom-tokens.css)） | Step 5-B-1 確定値 | 主な用途・コントラスト基準 |
| :--- | :--- | :--- | :--- | :--- |
| **Background** | `color/bg/canvas` | `--color-bg-canvas` | `#F8F7F4` | ページ全体下地（白寄りの淡い生成り） |
| | `color/bg/surface` | `--color-bg-surface` | `#FDFCFA` | 押せるカード・ヘッダー・モーダル（純白のギラつきを抑えた生成り白） |
| | `color/bg/subtle` | `--color-bg-subtle` | `#F2F0EB` | 影なしの沈み面（フィルター枠・非リンク Event・タグ・フッター・コールアウト） |
| | `color/bg/muted` | `--color-bg-muted` | `#EAE7E0` | サムネイル背景・補助ボタン hover 面 |
| | `color/bg/code` | `--color-bg-code` | `#21201D` | コードブロック背景（`pre`） |
| | `color/bg/badge-dark` | `--color-bg-badge-dark` | `#2E2D29` | 限定公開バッジ |
| | `color/bg/pill-overlay` | `--color-bg-pill-overlay` | `rgba(26, 25, 23, 0.78)` | サムネイル上「限定公開」ピル |
| | `color/bg/backdrop` | `--color-bg-backdrop` | `rgba(26, 25, 23, 0.56)` | `<dialog>::backdrop` |
| **Text** | `color/text/primary` | `--color-text-primary` | `#1A1917` | 見出し・強調ラベル（対 surface 17.13:1） |
| | `color/text/body` | `--color-text-body` | `#2E2D29` | 本文テキスト（対 canvas 12.87:1） |
| | `color/text/secondary` | `--color-text-secondary` | `#57544D` | 補助説明・引用・タグ文字（対 subtle 6.63:1） |
| | `color/text/muted` | `--color-text-muted` | `#6B675E` | 日付・注釈・フッター（対 subtle 4.95:1） |
| | `color/text/disabled` | `--color-text-disabled` | `#9E9A90` | 無効状態（リセットボタン等） |
| | `color/text/inverse` | `--color-text-inverse` | `#FDFCFA` | 濃色ボタン・バッジ上テキスト |
| **Border** | `color/border/subtle` | `--color-border-subtle` | `#ECEAE3` | 非リンク Event 行・サムネ区切り線・見出し下線 |
| | `color/border/default` | `--color-border-default` | `#E2DFD7` | カード・モーダル・テーブル・タイムライン縦線 |
| | `color/border/strong` | `--color-border-strong` | `#CCC8BE` | 未選択チップ枠・Secondary ボタン枠・トースト枠 |
| | `color/border/input` | `--color-border-input` | `#6F6B62` | 入力フォーム枠（対 surface 5.18:1 / WCAG 1.4.11 >= 3:1） |
| | `color/border/input-readonly` | `--color-border-input-readonly` | `#8A857A` | 控え URL 枠・通知閉じるボタン枠（対 surface 3.58:1） |
| **Action（案 B：墨黒主体）** | `color/action/primary` *(新規)* | `--color-action-primary` | `#1A1917` | 主要ボタン・選択中フィルターチップ（対 inverse 17.13:1） |
| | `color/action/primary-hover` *(新規)* | `--color-action-primary-hover` | `#33312D` | 主要アクション hover |
| | `color/action/primary-subtle` *(新規)* | `--color-action-primary-subtle` | `#F2F0EB` | Secondary ボタン hover 背景 |
| **Accent / Link（ベロ藍）** | `color/accent/primary` | `--color-accent-primary` | `#1E4B7A` | リンク・カード／Event hover 時タイトル（北斎『登戸浦』ベロ藍・対 surface 8.74:1） |
| | `color/accent/primary-hover` | `--color-accent-primary-hover` | `#133457` | リンク hover（濃ベロ藍・対 surface 12.6:1） |
| | `color/accent/primary-subtle` | `--color-accent-primary-subtle` | `#ECF1F7` | フィルターチップ hover 背景（淡ベロ藍） |
| | `color/accent/border` | `--color-accent-border` | `#316091` | カード hover 枠・タイムラインドット（中ベロ藍・対 surface 6.38:1） |
| | `color/link/visited` | `--color-link-visited` | `#634175` | 訪問済みリンク（落ち着いた紫・対 canvas 7.71:1） |
| **Focus** | `color/focus/outline` | `--color-focus-outline` | `#1A1917` | DADS 準拠フォーカスリング（墨黒枠 `3px`） |
| | `color/focus/halo` | `--color-focus-halo` | `#F2C94C` | DADS 準拠フォーカスリング（黄ハロー） |
| **Status** | `color/status/success-bg` / `border` / `text` | `--color-status-success-*` | `#EDF5F0` / `#2A6B43` / `#1B4D2E` | 承認済みピル・成功トースト（文字対背景 8.9:1） |
| | `color/status/warning-bg` / `border` / `text` *(text 新規)* | `--color-status-warning-*` | `#FBF5E6` / `#8A6100` / `#1A1917` | 承認待ちピル・再確認ステータス |
| | `color/status/error-bg` / `border` / `text` | `--color-status-error-*` | `#FDF2F2` / `#A62626` / `#A62626` | バリデーションエラー・エラートースト（文字対背景 6.55:1） |

### 3.3 Collection 3: `Layout & Radius`（Mode: `Value` / 21 変数）

- **形状による役割分離（Step 5-B-1 確定方針）**:
  - **読む面・器（カード・フィルター枠・モーダル・画像・入力欄・Event 行）**: シャープな **`4px`**（`--radius-surface` = `radius/4`）、タグ・バッジ・インラインコードは最小 **`2px`**（`--radius-xs` = `radius/2` ※5-B-2 で Figma へ追加）。
  - **純然たるアクション部品（Primary / Secondary ボタン・FilterChip・閉じるボタン・ステータス pill）**: 左右完全丸の **ピル型 `9999px`**（`--radius-control` = `radius/full`）。
- **角丸（`CORNER_RADIUS`）**: `radius/2` *(5-B-2 追加)*, `radius/4`, `radius/6`, `radius/8`, `radius/12`, `radius/full`
- **余白（`GAP`）**: `spacing/4`, `6`, `8`, `10`, `12`, `16`, `20`, `24`, `32`, `40`, `64`
- **コンテナ幅（`WIDTH_HEIGHT`）**: `container/default`（1024）, `container/belongs`（896）, `container/detail`（768）, `container/dialog`（576）

### 3.4 Typography & Elevation（Step 5-B-1 確定仕様）

- **フォントファミリー＆ウェイト（Google Fonts 配信・Figma 標準搭載検証済み）**:
  - 見出し・本文：`--font-family-display` / `--font-family-body` = `'DM Sans', 'Zen Kaku Gothic New', system-ui, sans-serif`
  - コード・控え URL：`--font-family-code` = `ui-monospace, monospace`
  - **4 段階ウェイト運用**: `400`（`--font-weight-regular`：本文・注釈）、`500`（`--font-weight-medium`：西暦・通常チップ・ロールタグ・非リンク Event・メタ項目名 `dt`・ナビ）、`700`（`--font-weight-bold`：H1〜H4・カードタイトル・ボタン・選択中チップ・バッジ）、`900`（`--font-weight-black`：サイトブランド `kairi.me`）
  - **西暦の脱・等幅フォント**: `.year-section__heading` は等幅をやめ、プロポーショナル（`DM Sans`）＋ `font-variant-numeric: tabular-nums`（`26px` / Weight `500` / 字間 `-0.025em`）へ変更。`<time>` も `tabular-nums` を適用。
  - **Text Styles（13 種 — Step 5-B-2 冒頭で Figma 側も `Zen Kaku Gothic New` / `DM Sans` へ同期）**:
    - `Heading/H1 Desktop (clamp 32〜48px, 700, 120%, -2.5%)` / `Heading/H1 Mobile (32px, 700, 120%, -2.5%)` / `Heading/H2 (26px, 700, 130%, -1.5%)` / `Heading/H3 (20px, 700, 140%, -1.5%)` / `Heading/Card Title (18px, 700, 150%)` / `Year Heading (26px, 500, 120%, -2.5%, DM Sans)` / `Body/*` / `UI/*` / `Mono/Code (14px, 400, 160%)`
- **Elevation（控えめな「押せる感」を伝えるウォーム墨色多層シャドウ）**:
  - 押せるカード（`TimelineWorkCard`・インタラクティブ `TimelineEventItem`）のみ生成り白面 `#FDFCFA`＋極細枠＋微かな接地影を持ち、押せない補助面（フィルター枠・非リンク `Event` 行・タグ）は影なしの沈み面 `#F2F0EB` とすることで、視覚的にクリック可否を伝える。
  - `--shadow-card`：`0 1px 2px rgba(26, 25, 23, 0.05), 0 1px 3px rgba(26, 25, 23, 0.03)`
  - `--shadow-card-hover`：`0 6px 16px -2px rgba(26, 25, 23, 0.09), 0 2px 6px -1px rgba(26, 25, 23, 0.05)`（ホバー時は `translateY(-1px)` ＆ベロ藍枠へ変化、`prefers-reduced-motion` 対応）
  - `--shadow-control` / `--shadow-control-hover`：ボタン・チップ用の微かな立体影
  - `--shadow-toast`（Elevation/3 相当）／ `--shadow-dialog`（Elevation/4 相当）

### 3.5 CSS 適用構造と Figma 同期ステータス

1. **コード側（Step 5-B-1 完了済み）**:
   - [src/styles/custom-tokens.css](../src/styles/custom-tokens.css) を新設し、[src/layouts/BaseLayout.astro](../src/layouts/BaseLayout.astro) で [src/styles/dads-base.css](../src/styles/dads-base.css) の直後に読み込む構成へ移行済み。
   - 既存 CSS（`dads-base.css`・`notion-content.css`）および全 `.astro` / `.svelte` コンポーネントの直接 DADS 色・角丸・影参照をすべて Semantic 変数へ張り替え完了（残存 0 件）。
2. **Figma 側（Step 5-B-2 冒頭で実施）**:
   - Starter プラン MCP レート制限到達により、Figma `KairiMe_Portfolio` への値反映（`Primitives` 追加・`Semantic` 38 変数化＆WEB Code Syntax 更新・`Layout & Radius` `radius/2` 追加・Text/Effect Styles 更新・`02 Components` 角丸／影更新・`03 Screens` 全 10 画面目視＆WCAG AA 検証）は **Step 5-B-2 冒頭（Professional プラン切替直後）の最初のタスク** として実施する。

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
