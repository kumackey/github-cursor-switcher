# 📝 GitHub Cursor Switcher

GitHub の PR レビュー時に、ワンクリックで Cursor を開いてブランチを切り替えられる Chrome 拡張機能です。

## ✨ 機能

- GitHub の PR ページ（Files changed タブ）の各ファイルに「📝 Cursor」ボタンを追加
- クリックすると自動的に:
  1. ローカルリポジトリで `git switch` を実行してブランチを切り替え
  2. Cursor でファイル（またはリポジトリ）を開く
- リポジトリマッピング設定画面で GitHub リポジトリとローカルパスを管理

## 🔧 必要な環境

- macOS（現在 macOS のみ対応）
- Google Chrome または Chromium ベースのブラウザ
- [Cursor](https://cursor.sh/) エディタ
- [jq](https://stedolan.github.io/jq/)（JSON パーサー）
  ```bash
  brew install jq
  ```

## 📦 インストール手順

### 1. プロジェクトをクローン

```bash
cd /Users/01056840/development
git clone [このリポジトリの URL] github-switch-cursor
cd github-switch-cursor
```

### 2. 依存関係をインストール

```bash
npm install
```

### 3. ビルド

```bash
npm run build
```

ビルドが完了すると `dist/` ディレクトリに拡張機能のファイルが生成されます。

### 4. Chrome に拡張機能を読み込む

1. Chrome で `chrome://extensions/` を開く
2. 右上の「デベロッパーモード」をオンにする
3. 「パッケージ化されていない拡張機能を読み込む」をクリック
4. `dist/` ディレクトリを選択

### 5. 拡張機能 ID を確認

`chrome://extensions/` で拡張機能の ID（例: `abcdefghijklmnopqrstuvwxyzabcdef`）をメモしておきます。

### 6. Native Messaging Host をインストール

```bash
cd native-host
./install.sh
```

インストールスクリプトが拡張機能 ID を聞いてくるので、手順5でメモした ID を入力します。

### 7. リポジトリマッピングを設定

1. Chrome の拡張機能アイコンをクリック
2. 「GitHub Cursor Switcher」の設定（歯車アイコン）を開く
3. GitHub リポジトリ（例: `octocat/Hello-World`）とローカルパス（例: `/Users/username/projects/Hello-World`）のマッピングを追加
4. 「💾 保存」をクリック

## 🚀 使い方

1. GitHub の PR ページを開く
2. 「Files changed」タブに移動
3. 各ファイルの横に「📝 Cursor」ボタンが表示される
4. ボタンをクリックすると、Cursor が開いてブランチが切り替わる

## 🛠️ 開発

### 開発モード（ファイル変更を監視）

```bash
npm run dev
```

### 型チェック

```bash
npm run type-check
```

### プロジェクト構造

```
github-switch-cursor/
├── src/
│   ├── manifest.json        # Chrome 拡張のマニフェスト
│   ├── types.ts             # TypeScript 型定義
│   ├── background.ts        # バックグラウンドスクリプト（Native Messaging）
│   ├── content.ts           # コンテンツスクリプト（ボタン追加）
│   ├── options.html         # 設定画面
│   └── options.ts           # 設定画面のロジック
├── native-host/
│   ├── cursor-opener.sh     # Native Messaging Host（シェルスクリプト）
│   ├── com.github.cursor.opener.json  # Native Host マニフェスト
│   └── install.sh           # インストールスクリプト
├── dist/                    # ビルド出力（gitignore）
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## 🐛 トラブルシューティング

### ボタンを押しても何も起こらない

1. ブラウザのコンソール（F12）でエラーを確認
2. ログファイルを確認: `~/Library/Logs/cursor-opener.log`
3. リポジトリマッピングが正しく設定されているか確認

### "jq is not installed" エラー

```bash
brew install jq
```

### "Native host error" が出る

1. Native Messaging Host が正しくインストールされているか確認:
   ```bash
   ls -la "$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.github.cursor.opener.json"
   ```
2. manifest ファイルの `path` と `allowed_origins` が正しいか確認
3. `cursor-opener.sh` に実行権限があるか確認

### ブランチが見つからない

1. ローカルリポジトリで `git fetch` を手動で実行
2. ブランチ名が正しいか確認（スクリプトは自動で `git fetch` を実行しますが、ネットワーク問題等で失敗する場合があります）

## 📝 ライセンス

個人利用向けプロジェクトです。

## 🤝 貢献

個人使用を想定していますが、改善案や問題があれば Issue を作成してください。

## 🙏 謝辞

- [Chrome Extensions Documentation](https://developer.chrome.com/docs/extensions/)
- [Native Messaging](https://developer.chrome.com/docs/apps/nativeMessaging/)

