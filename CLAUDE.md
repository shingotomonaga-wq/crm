# CLAUDE.md — 顧客管理アプリ 開発ガイド

## 1. 技術スタック

| 技術 | 用途 |
|---|---|
| HTML5 | マークアップ・画面構造 |
| JavaScript (ES2020+, vanilla) | ロジック全般 |
| Tailwind CSS (CDN) | スタイリング |
| localStorage | データ永続化 |

- フレームワーク・ライブラリ: **なし**
- ビルドツール・npm: **使わない**
- サーバー・外部API: **使わない**

---

## 2. ディレクトリ構成

```
/
├── index.html   # HTML骨格・CDN読み込み・ビュー/ペインの受け皿
├── app.js       # アプリロジック全般（CRUD・イベント・描画）
└── styles.css   # Tailwindで賄えないカスタムスタイルのみ
```

### 各ファイルの責務

**index.html**
- Tailwind CDN の `<script>` タグ
- `styles.css` の `<link>`
- 上部タブ（顧客 / パイプライン）
- 顧客ビュー: 左ペイン（幅340px固定）＋右ペイン（flex-1）の骨格
- 右ペインの4テンプレート: `pane-empty` / `pane-detail` / `pane-customer-form` / `pane-deal-form`
- パイプラインビュー: 3列カンバンの骨格
- `<script src="app.js">` の読み込み（bodyの末尾）

**app.js**
- 即時実行関数（IIFE）で全体を包む
- ストレージ操作・CRUD・レンダリング・イベントバインドをすべてここに記述

**styles.css**
- Tailwindで表現できないスタイル（スクロールバー非表示・カンバンカードのアクセントライン等）のみ記述
- 原則として最小限に抑える

---

## 3. コーディング規約

### ビュー切替方式

上部タブで2つのビューを切り替える。`hidden` クラスの付け外しで実装する。

```js
function switchView(view) { // view: 'customers' | 'pipeline'
  ['customers', 'pipeline'].forEach(v => {
    document.getElementById(`view-${v}`).classList.toggle('hidden', v !== view);
  });
}
```

### 右ペインのモード切替方式

顧客ビューの右ペインは4モードを `hidden` クラスで切り替える。

```js
function showPane(mode) { // mode: 'empty' | 'detail' | 'customer-form' | 'deal-form'
  ['empty', 'detail', 'customer-form', 'deal-form'].forEach(m => {
    document.getElementById(`pane-${m}`).classList.toggle('hidden', m !== mode);
  });
}
```

### ID 命名規則

| 要素 | ID |
|---|---|
| 顧客ビュー全体 | `view-customers` |
| パイプラインビュー全体 | `view-pipeline` |
| 空状態パネル | `pane-empty` |
| 顧客詳細パネル | `pane-detail` |
| 顧客フォームパネル | `pane-customer-form` |
| 商談フォームパネル | `pane-deal-form` |
| 左ペインのリスト | `customer-list` |
| 検索ボックス | `search-input` |
| 新規顧客ボタン | `btn-new-customer` |
| 見込み列 | `pipeline-lead` |
| 提案列 | `pipeline-proposal` |
| 成約列 | `pipeline-won` |

- JS変数・関数はキャメルケース: `saveCustomer`, `renderList`, `openDealForm`
- HTML の id はケバブケース: `pane-detail`, `btn-new-customer`
- フォームの入力要素は `input-` プレフィックス: `input-company`, `input-deal-title`
- ボタンは `btn-` プレフィックス: `btn-save-customer`, `btn-delete-deal`

### 関数の長さ

- **1関数50行以内**を厳守。超える場合は責務を分割する。

### 変数宣言

- `const` を優先する。再代入が必要な場合のみ `let`。
- `var` は使わない。

### グローバル汚染禁止

- `app.js` 全体を即時実行関数（IIFE）で包む。

```js
(function () {
  'use strict';
  // すべてのコードをここに記述
})();
```

### コメント方針

- **なぜそうするかが自明でない箇所**にのみ1行コメントを書く。
- 関数の動作説明コメントは書かない（関数名・変数名で自明にする）。
- TODO/FIXME は残さない。

---

## 4. データ構造

### 顧客（1件）

```js
{
  id:          String,   // crypto.randomUUID() で生成
  company:     String,   // 会社名（必須）
  name:        String,   // 担当者名（必須）
  title:       String,   // 役職（任意、空文字可）
  email:       String,   // メール（任意、空文字可）
  phone:       String,   // 電話（任意、空文字可）
  memo:        String,   // メモ（任意、空文字可）
  createdAt:   String,   // ISO 8601 文字列（new Date().toISOString()）
}
```

### 商談（1件）

```js
{
  id:          String,   // crypto.randomUUID() で生成
  customerId:  String,   // 顧客の id を参照（1対多の外部キー）
  title:       String,   // 商談タイトル（必須）
  amount:      Number,   // 金額・円・整数（任意、0可）
  status:      String,   // "lead" | "proposal" | "won"
  followUpMemo: String,  // フォローアップメモ（任意、空文字可）
  createdAt:   String,   // ISO 8601 文字列
  updatedAt:   String,   // ISO 8601 文字列（保存のたびに更新）
}
```

### localStorage キー

| キー | 値 |
|---|---|
| `crm-customers` | 顧客オブジェクトの配列を JSON.stringify した文字列 |
| `crm-deals` | 商談オブジェクトの配列を JSON.stringify した文字列 |

### 1対多の紐付け方針

- 商談は `customerId` に顧客の `id` を保持する。
- 顧客を削除するとき、`customerId` が一致する商談をすべて連鎖削除する。
- 顧客詳細の商談一覧は `deals.filter(d => d.customerId === customer.id)` で取得する。

---

## 5. デザイン規約

### 配色

| 役割 | 値 |
|---|---|
| アクセント（ボタン・ハイライト） | `#c15f3c` |
| 背景 | `#ffffff`（白基調） |
| サイドバー背景 | `#f9fafb`（gray-50相当） |
| ボーダー | `#e5e7eb`（gray-200相当） |

### ステータスバッジ

| ステータス | 表示文字 | スタイル |
|---|---|---|
| `lead` | 見込み | `bg-gray-100 text-gray-700` |
| `proposal` | 提案 | `bg-orange-100 text-orange-700` |
| `won` | 成約 | `bg-green-100 text-green-700` |

### カンバンカードのアクセントライン

各カードの左端に3pxの縦ラインをステータス色で表示する（`styles.css` に記述）。

| ステータス | ライン色 |
|---|---|
| `lead` | `#9ca3af`（gray-400） |
| `proposal` | `#c15f3c`（アクセントカラー） |
| `won` | `#16a34a`（green-600） |

### フォント

```css
font-family: "游ゴシック", "Yu Gothic", sans-serif;
```

### レイアウト

- 上部タブ: 高さ `48px` 固定
- 左ペイン（顧客ビュー）: 幅 `340px` 固定、高さ `calc(100vh - 48px)`、縦スクロール可
- 右ペイン: `flex-1`、高さ `calc(100vh - 48px)`、縦スクロール可
- カンバン列: 等幅3列、最小高さ `calc(100vh - 48px)`

### 角丸・影

- 角丸: `rounded-lg`（8px）で統一
- 影: `shadow-sm` を基本とし、強調は `shadow-md` まで

### ボタン

- プライマリ（保存・登録）: 背景 `#c15f3c`、テキスト白
- セカンダリ（キャンセル等）: 背景白、ボーダーあり
- 危険（削除）: Tailwind `bg-red-500` 系
- ステータス移動（←→）: `bg-gray-100` 系、小サイズ

### 顧客の並び順

- `createdAt` の降順（新しい順）

---

## 6. ワークフロー

1. **変更前**: `spec.md` で仕様を確認し、変更対象の機能を特定する。
2. **実装**: `index.html` → `app.js` → `styles.css` の順に変更する。
3. **動作確認**: ブラウザで `index.html` を直接開き（`file://`）、以下を確認する。
   - 該当機能の正常系フロー
   - データが localStorage に正しく保存・読み込みされること（DevTools → Application → localStorage）
   - コンソールエラーが出ていないこと

---

## 7. やってはいけないこと

| 禁止事項 | 理由 |
|---|---|
| `npm install` / `package.json` の使用 | ビルド不要の構成が要件 |
| webpack / Vite 等のバンドラ使用 | 同上 |
| サーバー起動（Node.js / Python等） | クライアントオンリー構成が要件 |
| 外部API の呼び出し（fetch / XHR） | オフライン動作・プライバシー要件 |
| フレームワーク（React / Vue 等）の導入 | vanilla JS 縛りが要件 |
| `var` の使用 | スコープ起因のバグを防ぐ |
| グローバルスコープへの直接定義 | IIFE で包むこと |
| 関数1つが50行を超えること | 可読性・保守性のため分割する |
| 顧客削除時に商談を残すこと | 孤立レコードが生じデータ不整合になる |
