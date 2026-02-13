import type { NativeResponse, OpenInTerminalMessage } from './types';

const NATIVE_HOST_NAME = 'com.github.terminal.opener';

// Content script からのメッセージを受信
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'openInTerminal') {
    handleOpenInTerminal(message as OpenInTerminalMessage)
      .then(sendResponse)
      .catch((error) => {
        console.error('Error opening in terminal:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true; // 非同期レスポンスを返すため
  }
});

async function handleOpenInTerminal(message: OpenInTerminalMessage): Promise<NativeResponse> {
  try {
    // Native Messaging Host に接続
    const port = chrome.runtime.connectNative(NATIVE_HOST_NAME);

    return new Promise<NativeResponse>((resolve, reject) => {
      // タイムアウト設定（10秒）
      const timeout = setTimeout(() => {
        port.disconnect();
        reject(new Error('Native host timeout'));
      }, 10000);

      // レスポンス受信
      port.onMessage.addListener((response: NativeResponse) => {
        clearTimeout(timeout);
        port.disconnect();
        resolve(response);
      });

      // エラーハンドリング
      port.onDisconnect.addListener(() => {
        clearTimeout(timeout);
        const error = chrome.runtime.lastError;
        if (error) {
          reject(new Error(`Native host error: ${error.message}`));
        }
      });

      // メッセージ送信
      port.postMessage({
        repoPath: message.repoPath,
        branch: message.branch,
        filePath: message.filePath,
        owner: message.owner,
        repo: message.repo,
        prUrl: message.prUrl,
      });
    });
  } catch (error) {
    throw new Error(
      `Failed to connect to native host: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}
