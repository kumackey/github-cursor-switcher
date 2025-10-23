#!/bin/bash

# Native Messaging Host インストールスクリプト

set -e

echo "🚀 GitHub Cursor Switcher - Native Messaging Host インストール"
echo ""

# 現在のディレクトリを取得
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
CURSOR_OPENER_PATH="$SCRIPT_DIR/cursor-opener.sh"

# cursor-opener.sh に実行権限を付与
echo "📝 cursor-opener.sh に実行権限を付与..."
chmod +x "$CURSOR_OPENER_PATH"

# manifest ファイルをコピー
MANIFEST_SOURCE="$SCRIPT_DIR/com.github.cursor.opener.json"
MANIFEST_DEST="$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.github.cursor.opener.json"

# ディレクトリを作成
mkdir -p "$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"

# manifest ファイルのパスを更新
echo "📝 manifest ファイルを作成: $MANIFEST_DEST"
cat "$MANIFEST_SOURCE" | sed "s|/REPLACE_WITH_ACTUAL_PATH/cursor-opener.sh|$CURSOR_OPENER_PATH|g" > "$MANIFEST_DEST.tmp"

# 拡張機能 ID を設定
echo ""
echo "⚠️  Chrome 拡張機能の ID が必要です"
echo ""
echo "拡張機能 ID の取得方法:"
echo "1. Chrome で chrome://extensions/ を開く"
echo "2. 右上の「デベロッパーモード」をオンにする"
echo "3. この拡張機能の ID（例: abcdefghijklmnopqrstuvwxyzabcdef）をコピー"
echo ""
read -p "拡張機能 ID を入力してください: " EXTENSION_ID

if [ -z "$EXTENSION_ID" ]; then
  echo "❌ 拡張機能 ID が入力されませんでした"
  rm "$MANIFEST_DEST.tmp"
  exit 1
fi

# ID を manifest に設定
cat "$MANIFEST_DEST.tmp" | sed "s|REPLACE_WITH_EXTENSION_ID|$EXTENSION_ID|g" > "$MANIFEST_DEST"
rm "$MANIFEST_DEST.tmp"

echo ""
echo "✅ インストール完了！"
echo ""
echo "📍 インストール済みファイル:"
echo "  - Native Host: $CURSOR_OPENER_PATH"
echo "  - Manifest: $MANIFEST_DEST"
echo ""
echo "🔍 必要な依存関係:"
echo "  - jq: JSON パーサー"
echo ""

# jq の確認
if command -v jq &> /dev/null; then
  echo "  ✅ jq はインストール済みです"
else
  echo "  ❌ jq がインストールされていません"
  echo "  インストール方法: brew install jq"
fi

echo ""
echo "🎉 セットアップが完了しました！"
echo ""
echo "次のステップ:"
echo "1. Chrome で拡張機能を読み込む（chrome://extensions/ で「パッケージ化されていない拡張機能を読み込む」）"
echo "2. 拡張機能の設定画面でリポジトリマッピングを設定"
echo "3. GitHub の PR ページで試してみてください！"

