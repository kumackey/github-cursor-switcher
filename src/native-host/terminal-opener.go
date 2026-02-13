package main

import (
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// ログファイル
var logFile string

// Message は Chrome から受信するメッセージ
type Message struct {
	RepoPath string `json:"repoPath"`
	Branch   string `json:"branch"`
	FilePath string `json:"filePath,omitempty"`
	Owner    string `json:"owner,omitempty"`
	Repo     string `json:"repo,omitempty"`
	PrURL    string `json:"prUrl,omitempty"`
}

// Response は Chrome に返すレスポンス
type Response struct {
	Success bool   `json:"success"`
	Error   string `json:"error,omitempty"`
}

func init() {
	home, _ := os.UserHomeDir()
	logFile = filepath.Join(home, "Library", "Logs", "terminal-opener.log")
}

func log(message string) {
	f, err := os.OpenFile(logFile, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0644)
	if err != nil {
		return
	}
	defer f.Close()

	timestamp := time.Now().Format("2006-01-02 15:04:05")
	fmt.Fprintf(f, "[%s] %s\n", timestamp, message)
}

// readMessage は stdin から Native Messaging プロトコルでメッセージを読み取る
func readMessage() (*Message, error) {
	// 最初の4バイト（メッセージ長）を読み取る
	var length uint32
	if err := binary.Read(os.Stdin, binary.LittleEndian, &length); err != nil {
		return nil, fmt.Errorf("failed to read message length: %w", err)
	}

	log(fmt.Sprintf("Message length: %d", length))

	// メッセージ本体を読み取る
	messageBytes := make([]byte, length)
	if _, err := io.ReadFull(os.Stdin, messageBytes); err != nil {
		return nil, fmt.Errorf("failed to read message body: %w", err)
	}

	log(fmt.Sprintf("Received message: %s", string(messageBytes)))

	// JSON をパース
	var message Message
	if err := json.Unmarshal(messageBytes, &message); err != nil {
		return nil, fmt.Errorf("failed to parse JSON: %w", err)
	}

	return &message, nil
}

// sendMessage は stdout に Native Messaging プロトコルでメッセージを送信
func sendMessage(response Response) error {
	messageBytes, err := json.Marshal(response)
	if err != nil {
		return fmt.Errorf("failed to marshal JSON: %w", err)
	}

	// メッセージ長を送信
	length := uint32(len(messageBytes))
	if err := binary.Write(os.Stdout, binary.LittleEndian, length); err != nil {
		return fmt.Errorf("failed to write message length: %w", err)
	}

	// メッセージ本体を送信
	if _, err := os.Stdout.Write(messageBytes); err != nil {
		return fmt.Errorf("failed to write message body: %w", err)
	}

	log(fmt.Sprintf("Sent response: %s", string(messageBytes)))
	return nil
}

// runCommand はコマンドを実行
func runCommand(name string, args []string, dir string) (string, error) {
	log(fmt.Sprintf("Running command: %s %v (cwd: %s)", name, args, dir))

	cmd := exec.Command(name, args...)
	cmd.Dir = dir

	output, err := cmd.CombinedOutput()
	outputStr := string(output)

	if err != nil {
		log(fmt.Sprintf("Command failed: %s", outputStr))
		return outputStr, err
	}

	log(fmt.Sprintf("Command succeeded: %s", outputStr))
	return outputStr, nil
}

// resolveUserEnv はユーザーのインタラクティブシェルから PATH と claude バイナリパスを取得する
func resolveUserEnv() (claudePath string, userPATH string, err error) {
	shell := os.Getenv("SHELL")
	if shell == "" {
		shell = "/bin/zsh"
	}
	log(fmt.Sprintf("Resolving user env via: %s", shell))

	output, err := exec.Command(shell, "-i", "-c", "echo $PATH && which claude").CombinedOutput()
	if err != nil {
		return "", "", fmt.Errorf("failed to resolve user env: %w", err)
	}

	lines := strings.Split(strings.TrimSpace(string(output)), "\n")
	if len(lines) < 2 {
		return "", "", fmt.Errorf("unexpected output: %q", string(output))
	}
	userPATH = lines[0]
	claudePath = lines[1]
	log(fmt.Sprintf("User PATH: %s", userPATH))
	log(fmt.Sprintf("Claude binary: %s", claudePath))
	return claudePath, userPATH, nil
}

func main() {
	log("Script started")

	// メッセージを受信
	message, err := readMessage()
	if err != nil {
		log(fmt.Sprintf("Error reading message: %v", err))
		sendMessage(Response{Success: false, Error: err.Error()})
		return
	}

	log(fmt.Sprintf("Parsed - repoPath: %s, branch: %s, filePath: %s, prUrl: %s",
		message.RepoPath, message.Branch, message.FilePath, message.PrURL))

	// パラメータチェック
	if message.RepoPath == "" {
		sendMessage(Response{Success: false, Error: "Missing repoPath"})
		return
	}

	if message.Branch == "" {
		sendMessage(Response{Success: false, Error: "Missing branch"})
		return
	}

	// リポジトリディレクトリの存在確認
	if _, err := os.Stat(message.RepoPath); os.IsNotExist(err) {
		sendMessage(Response{Success: false, Error: fmt.Sprintf("Repository directory not found: %s", message.RepoPath)})
		return
	}

	gitDir := filepath.Join(message.RepoPath, ".git")
	if _, err := os.Stat(gitDir); os.IsNotExist(err) {
		sendMessage(Response{Success: false, Error: fmt.Sprintf("Not a git repository: %s", message.RepoPath)})
		return
	}

	// Git fetch（タイムアウト付き、失敗しても続行）
	log("Running git fetch...")
	_, err = runCommand("git", []string{"fetch", "origin"}, message.RepoPath)
	if err != nil {
		log(fmt.Sprintf("Git fetch failed (continuing anyway): %v", err))
	} else {
		log("Git fetch succeeded")
	}

	// ブランチに切り替え
	log(fmt.Sprintf("Switching to branch: %s", message.Branch))
	_, err = runCommand("git", []string{"switch", message.Branch}, message.RepoPath)

	if err != nil {
		// リモートブランチから作成を試みる
		log(fmt.Sprintf("Local branch not found, trying to create from origin/%s", message.Branch))
		_, err = runCommand("git", []string{"switch", "-c", message.Branch, fmt.Sprintf("origin/%s", message.Branch)}, message.RepoPath)

		if err != nil {
			sendMessage(Response{Success: false, Error: fmt.Sprintf("Failed to switch to branch: %s", message.Branch)})
			return
		}
	}

	log(fmt.Sprintf("Successfully switched to branch: %s", message.Branch))

	// 開くディレクトリを決定
	var openPath string

	if message.Owner == "quipper" && message.Repo == "monorepo" && message.FilePath != "" {
		// monorepo の場合: ファイルパスの第1ディレクトリで開く
		firstDir := strings.SplitN(message.FilePath, "/", 2)[0]
		openPath = filepath.Join(message.RepoPath, firstDir)
		log(fmt.Sprintf("Monorepo detected, opening subdirectory: %s", openPath))

		// ディレクトリが存在しない場合はリポジトリルートにフォールバック
		if info, err := os.Stat(openPath); err != nil || !info.IsDir() {
			log("Subdirectory not found or not a directory, falling back to repo root")
			openPath = message.RepoPath
		}
	} else {
		openPath = message.RepoPath
		log(fmt.Sprintf("Opening repository root in terminal: %s", openPath))
	}

	// ユーザー環境の解決（claude パスと PATH）
	claudeBin, userPATH, err := resolveUserEnv()
	if err != nil {
		sendMessage(Response{Success: false, Error: fmt.Sprintf("Claude CLI not found: %v", err)})
		return
	}

	// 一時スクリプトを作成（ユーザーの PATH を引き継ぐ）
	scriptContent := fmt.Sprintf("#!/bin/bash\nexport PATH='%s'\ncd '%s'\nexec %s \"/fetch-pr %s\"\n", userPATH, openPath, claudeBin, message.PrURL)
	tmpFile := filepath.Join(os.TempDir(), "terminal-opener-cmd.sh")
	if err := os.WriteFile(tmpFile, []byte(scriptContent), 0755); err != nil {
		sendMessage(Response{Success: false, Error: fmt.Sprintf("Failed to create temp script: %v", err)})
		return
	}
	log(fmt.Sprintf("Created temp script: %s", tmpFile))

	// Ghostty の新しいウインドウで実行
	// --command でデフォルトシェルを置き換え、-e の余分なタブを防ぐ
	_, err = runCommand("open", []string{
		"-na", "Ghostty",
		"--args",
		fmt.Sprintf("--working-directory=%s", openPath),
		fmt.Sprintf("--command=%s", tmpFile),
	}, message.RepoPath)
	if err != nil {
		sendMessage(Response{Success: false, Error: fmt.Sprintf("Failed to open Ghostty. Make sure Ghostty is installed. Error: %v", err)})
		return
	}

	log("Successfully opened Ghostty with claude")
	sendMessage(Response{Success: true})
}
