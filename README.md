# GitHub Terminal Switcher

GitHub の PR レビュー時に、ワンクリックで Ghostty ターミナルを開いてブランチを切り替え、Claude Code で PR を確認できる Chrome 拡張機能です。

## 機能

- GitHub の PR ページ（Files changed タブ）の各ファイルに「💻 Terminal」ボタンを追加
- クリックすると自動的に:
  1. ローカルリポジトリで `git fetch` + `git switch` を実行してブランチを切り替え
  2. Ghostty で新しいウインドウを開く
  3. Claude Code を起動して PR の内容を取得（`/fetch-pr`）
- リポジトリマッピング設定画面で GitHub リポジトリとローカルパスを管理
- monorepo 対応（ファイルパスの第1ディレクトリで自動的にサブディレクトリを開く）

## 必要な環境

- macOS（現在 macOS のみ対応）
- Google Chrome または Chromium ベースのブラウザ
- [Ghostty](https://ghostty.org/) ターミナル
- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) CLI
- Go（Native Host ビルド用）
- Node.js（拡張機能ビルド用）

## インストール手順

### 1. プロジェクトをクローン

```bash
git clone https://github.com/kumackey/github-terminal-switcher.git
cd github-terminal-switcher
```

### 2. 依存関係をインストール

```bash
npm install
```

### 3. 拡張機能をビルド

```bash
npm run build
```

ビルドが完了すると `dist/` ディレクトリに拡張機能のファイルが生成されます。

### 4. Native Messaging Host をビルド

```bash
cd src/native-host
go build -o ../../dist/native-host/terminal-opener terminal-opener.go
```

### 5. Chrome に拡張機能を読み込む

1. Chrome で `chrome://extensions/` を開く
2. 右上の「デベロッパーモード」をオンにする
3. 「パッケージ化されていない拡張機能を読み込む」をクリック
4. `dist/` ディレクトリを選択

### 6. 拡張機能 ID を確認

`chrome://extensions/` で拡張機能の ID（例: `abcdefghijklmnopqrstuvwxyzabcdef`）をメモしておきます。

### 7. Native Messaging Host をインストール

Native Messaging Host のマニフェストを作成：

```bash
mkdir -p "$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"
```

`~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.github.terminal.opener.json` を作成し、以下の内容を記述（`YOUR_EXTENSION_ID` は手順6の ID に、`YOUR_PATH` は実際のインストールパスに置き換え）：

```json
{
  "name": "com.github.terminal.opener",
  "description": "Native messaging host for GitHub Terminal Switcher",
  "path": "YOUR_PATH/github-terminal-switcher/dist/native-host/terminal-opener",
  "type": "stdio",
  "allowed_origins": [
    "chrome-extension://YOUR_EXTENSION_ID/"
  ]
}
```

### 8. リポジトリマッピングを設定

1. Chrome の拡張機能アイコンをクリック
2. 「GitHub Terminal Switcher」の設定（歯車アイコン）を開く
3. GitHub リポジトリ（例: `octocat/Hello-World`）とローカルパス（例: `/Users/username/projects/Hello-World`）のマッピングを追加
4. 「💾 保存」をクリック

## 使い方

1. GitHub の PR ページを開く
2. 「Files changed」タブに移動
3. 各ファイルの横に「💻 Terminal」ボタンが表示される
4. ボタンをクリックすると、Ghostty が開いて Claude Code が PR の内容を表示する

## 開発

### 開発モード（ファイル変更を監視）

```bash
npm run dev
```

### 型チェック

```bash
npm run type-check
```

## トラブルシューティング

### ボタンを押しても何も起こらない

1. ブラウザのコンソール（F12）でエラーを確認
2. ログファイルを確認: `~/Library/Logs/terminal-opener.log`
3. リポジトリマッピングが正しく設定されているか確認

### "Native host error" が出る

1. Native Messaging Host が正しくインストールされているか確認:
   ```bash
   ls -la "$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.github.terminal.opener.json"
   ```
2. マニフェストファイルの `path` と `allowed_origins` が正しいか確認
3. `terminal-opener` バイナリがビルドされているか確認:
   ```bash
   ls -la dist/native-host/terminal-opener
   ```

### Claude CLI が見つからない

Native Messaging Host はシステムの最小限の PATH で動作します。`claude` コマンドが `~/.zshrc` で PATH に追加されている必要があります。ログで詳細を確認:

```bash
tail -20 ~/Library/Logs/terminal-opener.log
```

### ブランチが見つからない

1. ローカルリポジトリで `git fetch` を手動で実行
2. ブランチ名が正しいか確認（スクリプトは自動で `git fetch` を実行しますが、ネットワーク問題等で失敗する場合があります）

## ライセンス

MIT License

## 貢献

バグ報告や機能追加の提案は Issue で、プルリクエストも歓迎します。
