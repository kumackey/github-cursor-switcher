#!/bin/bash

# Native Messaging Host for GitHub Cursor Switcher
# このスクリプトは Chrome 拡張から呼び出され、Cursor でリポジトリを開きます

# Native Messaging プロトコル: stdin から JSON を受信、stdout に JSON を返す

# ログファイル（デバッグ用）
LOG_FILE="$HOME/Library/Logs/cursor-opener.log"

# ログ関数
log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> "$LOG_FILE"
}

log "Script started"

# stdin から JSON メッセージを読み取る
# Native Messaging プロトコル: 最初の4バイトはメッセージ長（リトルエンディアン）
read_message() {
  # 最初の4バイト（メッセージ長）を読み取る
  local length_bytes
  IFS= read -r -n 4 -d '' length_bytes
  
  if [ -z "$length_bytes" ]; then
    log "No input received"
    return 1
  fi
  
  # バイト列を数値に変換（リトルエンディアン）
  local length=$(printf '%d' "'${length_bytes:0:1}")
  length=$((length + $(printf '%d' "'${length_bytes:1:1}") * 256))
  length=$((length + $(printf '%d' "'${length_bytes:2:1}") * 65536))
  length=$((length + $(printf '%d' "'${length_bytes:3:1}") * 16777216))
  
  log "Message length: $length"
  
  # メッセージ本体を読み取る
  IFS= read -r -n "$length" -d '' message
  echo "$message"
}

# stdout に JSON メッセージを送信
send_message() {
  local message="$1"
  local length=${#message}
  
  # メッセージ長を4バイトで送信（リトルエンディアン）
  printf "\\$(printf '%03o' $((length & 0xFF)))"
  printf "\\$(printf '%03o' $(((length >> 8) & 0xFF)))"
  printf "\\$(printf '%03o' $(((length >> 16) & 0xFF)))"
  printf "\\$(printf '%03o' $(((length >> 24) & 0xFF)))"
  
  # メッセージ本体を送信
  printf "%s" "$message"
}

# メイン処理
main() {
  log "Reading message from stdin..."
  
  # メッセージを受信
  input=$(read_message)
  if [ -z "$input" ]; then
    log "Failed to read message"
    send_message '{"success":false,"error":"Failed to read message"}'
    exit 1
  fi
  
  log "Received: $input"
  
  # JSON をパース（jq を使用）
  if ! command -v jq &> /dev/null; then
    log "jq is not installed"
    send_message '{"success":false,"error":"jq is not installed. Please install it with: brew install jq"}'
    exit 1
  fi
  
  repo_path=$(echo "$input" | jq -r '.repoPath')
  branch=$(echo "$input" | jq -r '.branch')
  file_path=$(echo "$input" | jq -r '.filePath // empty')
  
  log "Parsed - repo_path: $repo_path, branch: $branch, file_path: $file_path"
  
  # 必須パラメータのチェック
  if [ -z "$repo_path" ] || [ "$repo_path" = "null" ]; then
    log "Missing repo_path"
    send_message '{"success":false,"error":"Missing repo_path"}'
    exit 1
  fi
  
  if [ -z "$branch" ] || [ "$branch" = "null" ]; then
    log "Missing branch"
    send_message '{"success":false,"error":"Missing branch"}'
    exit 1
  fi
  
  # リポジトリディレクトリの存在確認
  if [ ! -d "$repo_path" ]; then
    log "Repository directory not found: $repo_path"
    send_message "{\"success\":false,\"error\":\"Repository directory not found: $repo_path\"}"
    exit 1
  fi
  
  # Git リポジトリかチェック
  if [ ! -d "$repo_path/.git" ]; then
    log "Not a git repository: $repo_path"
    send_message "{\"success\":false,\"error\":\"Not a git repository: $repo_path\"}"
    exit 1
  fi
  
  # ディレクトリに移動
  cd "$repo_path" || {
    log "Failed to cd to $repo_path"
    send_message "{\"success\":false,\"error\":\"Failed to cd to $repo_path\"}"
    exit 1
  }
  
  log "Changed directory to $repo_path"
  
  # Git fetch して最新のブランチ情報を取得
  log "Running git fetch..."
  if ! git fetch origin 2>&1 | tee -a "$LOG_FILE"; then
    log "Git fetch failed, continuing anyway..."
  fi
  
  # ブランチの存在確認
  if ! git rev-parse --verify "$branch" &>/dev/null && \
     ! git rev-parse --verify "origin/$branch" &>/dev/null; then
    log "Branch not found: $branch"
    send_message "{\"success\":false,\"error\":\"Branch not found: $branch\"}"
    exit 1
  fi
  
  # ブランチに切り替え
  log "Switching to branch: $branch"
  if ! git switch "$branch" 2>&1 | tee -a "$LOG_FILE"; then
    # リモートブランチの場合は新規作成して追跡
    log "Local branch not found, trying to create from origin/$branch"
    if ! git switch -c "$branch" "origin/$branch" 2>&1 | tee -a "$LOG_FILE"; then
      log "Failed to switch to branch: $branch"
      send_message "{\"success\":false,\"error\":\"Failed to switch to branch: $branch\"}"
      exit 1
    fi
  fi
  
  log "Successfully switched to branch: $branch"
  
  # Cursor でファイルを開く
  if [ -n "$file_path" ] && [ "$file_path" != "null" ]; then
    # 特定のファイルを開く
    full_path="$repo_path/$file_path"
    log "Opening file in Cursor: $full_path"
    
    if [ ! -e "$full_path" ]; then
      log "File not found: $full_path"
      send_message "{\"success\":false,\"error\":\"File not found: $file_path\"}"
      exit 1
    fi
    
    open -a "Cursor" "$full_path" 2>&1 | tee -a "$LOG_FILE" || {
      log "Failed to open file in Cursor"
      send_message '{"success":false,"error":"Failed to open file in Cursor. Make sure Cursor is installed."}'
      exit 1
    }
  else
    # リポジトリのルートを開く
    log "Opening repository in Cursor: $repo_path"
    open -a "Cursor" "$repo_path" 2>&1 | tee -a "$LOG_FILE" || {
      log "Failed to open repository in Cursor"
      send_message '{"success":false,"error":"Failed to open repository in Cursor. Make sure Cursor is installed."}'
      exit 1
    }
  fi
  
  log "Successfully opened in Cursor"
  
  # 成功レスポンスを返す
  send_message '{"success":true}'
  
  log "Script finished successfully"
}

# スクリプト実行
main

