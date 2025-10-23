import type { OpenInCursorMessage, RepoMapping, StorageData } from './types';

// PR ページの情報を取得
function getPRInfo() {
  const pathParts = window.location.pathname.split('/');
  const owner = pathParts[1];
  const repo = pathParts[2];
  const prNumber = pathParts[4];

  // ブランチ名を取得（PR ヘッダーから）
  const branchElement = document.querySelector('.head-ref') as HTMLElement | null;
  const branch = branchElement?.textContent?.trim() || '';

  return { owner, repo, branch, prNumber };
}

// ファイル一覧の各ファイルにボタンを追加
function addCursorButtons() {
  // PR の Files changed タブのファイル一覧
  const fileHeaders = document.querySelectorAll('.file-header[data-path], .file-info[data-path]');

  fileHeaders.forEach((header) => {
    // 既にボタンがある場合はスキップ
    if (header.querySelector('.cursor-opener-btn')) {
      return;
    }

    const filePath = header.getAttribute('data-path');
    if (!filePath) return;

    // ボタンを作成
    const button = createCursorButton(filePath);

    // ボタンを適切な位置に挿入
    const actionsContainer =
      header.querySelector('.file-actions') || header.querySelector('.file-header-actions');

    if (actionsContainer) {
      actionsContainer.prepend(button);
    } else {
      header.appendChild(button);
    }
  });
}

// Cursor ボタンを作成
function createCursorButton(filePath: string): HTMLElement {
  const button = document.createElement('button');
  button.className = 'btn btn-sm cursor-opener-btn';
  button.textContent = '📝 Cursor';
  button.title = 'Open in Cursor';
  button.style.marginRight = '4px';

  button.addEventListener('click', async (e) => {
    e.preventDefault();
    e.stopPropagation();

    button.disabled = true;
    button.textContent = '⏳ Opening...';

    try {
      await openInCursor(filePath);
      button.textContent = '✅ Opened';
      setTimeout(() => {
        button.textContent = '📝 Cursor';
        button.disabled = false;
      }, 2000);
    } catch (error) {
      console.error('Failed to open in Cursor:', error);
      button.textContent = '❌ Failed';
      alert(
        `Cursor で開けませんでした: ${error instanceof Error ? error.message : 'Unknown error'}\n\n設定画面でリポジトリマッピングを確認してください。`
      );
      setTimeout(() => {
        button.textContent = '📝 Cursor';
        button.disabled = false;
      }, 2000);
    }
  });

  return button;
}

// Cursor でファイルを開く
async function openInCursor(filePath: string) {
  const prInfo = getPRInfo();

  // リポジトリマッピングを取得
  const result = await chrome.storage.sync.get('repoMappings');
  const repoMappings: RepoMapping = (result as StorageData).repoMappings || {};

  const repoKey = `${prInfo.owner}/${prInfo.repo}`;
  const localPath = repoMappings[repoKey];

  if (!localPath) {
    throw new Error(
      `リポジトリ "${repoKey}" のローカルパスが設定されていません。\n拡張機能の設定画面で追加してください。`
    );
  }

  if (!prInfo.branch) {
    throw new Error('ブランチ名を取得できませんでした。');
  }

  // Background script 経由で Native Host を呼び出し
  const message: OpenInCursorMessage = {
    action: 'openInCursor',
    repoPath: localPath,
    branch: prInfo.branch,
    filePath: filePath,
  };

  const response = await chrome.runtime.sendMessage(message);

  if (!response.success) {
    throw new Error(response.error || 'Unknown error');
  }
}

// ページ読み込み時とDOM変更時にボタンを追加
function init() {
  addCursorButtons();

  // DOM変更を監視（動的に読み込まれるファイルに対応）
  const observer = new MutationObserver(() => {
    addCursorButtons();
  });

  const filesContainer = document.querySelector('#files, .js-diff-progressive-container');
  if (filesContainer) {
    observer.observe(filesContainer, {
      childList: true,
      subtree: true,
    });
  }
}

// ページ読み込み完了時に初期化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
