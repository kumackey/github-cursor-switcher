import type { OpenInCursorMessage, RepoMapping, StorageData } from './types';

/**
 * ブランチ名を取得（旧UI・新UI両対応）
 */
function extractBranchName(): string {
  // パターン1: 旧UI - .head-ref クラス
  const headRefElement = document.querySelector('.head-ref') as HTMLElement | null;
  if (headRefElement?.textContent?.trim()) {
    return headRefElement.textContent.trim();
  }

  // パターン2: 新UI - [data-hovercard-type="pull_request"] の中の span
  const hovercardElement = document.querySelector(
    '[data-hovercard-type="pull_request"] span.css-truncate-target'
  ) as HTMLElement | null;
  if (hovercardElement?.textContent?.trim()) {
    return hovercardElement.textContent.trim();
  }

  // パターン3: "from" の後のブランチ名（新旧UI共通のフォールバック）
  // 例: "username wants to merge ... from branch-name into ..."
  const pageText = document.body.textContent || '';
  const fromMatch = pageText.match(/\bfrom\s+([^\s]+)\s+into\b/);
  if (fromMatch?.[1]) {
    // ユーザー名プレフィックスを除去 (例: "username:branch" -> "branch")
    const branchName = fromMatch[1].split(':').pop() || '';
    if (branchName) {
      return branchName;
    }
  }

  // パターン4: URL から取得を試みる（GitHub API 呼び出しも可能だが、まずは DOM から）
  // data-url 属性などからブランチ名を探す
  const branchLinks = Array.from(document.querySelectorAll('a[href*="/tree/"]'));
  for (const link of branchLinks) {
    const href = link.getAttribute('href');
    if (href) {
      const match = href.match(/\/tree\/([^/?#]+)/);
      if (match?.[1]) {
        // PR の head ブランチかどうかを確認（base ではなく）
        const isHeadBranch = link.closest('.head-ref') !== null;
        if (isHeadBranch) {
          return decodeURIComponent(match[1]);
        }
      }
    }
  }

  return '';
}

// PR ページの情報を取得
function getPRInfo() {
  const pathParts = window.location.pathname.split('/');
  const owner = pathParts[1];
  const repo = pathParts[2];
  const prNumber = pathParts[4];

  // ブランチ名を取得
  const branch = extractBranchName();

  return { owner, repo, branch, prNumber };
}

/**
 * ファイルヘッダー要素からファイルパスを抽出
 * 旧UI: data-path 属性から取得
 * 新UI: <code> タグ内のテキストから取得
 */
function extractFilePath(header: Element): string | null {
  // 旧UI: data-path 属性
  const dataPath = header.getAttribute('data-path');
  if (dataPath) {
    return dataPath;
  }

  // 新UI: <code> タグ内のファイルパス
  // パターン1: h3 > a > code
  const codeInLink = header.querySelector('h3 a code');
  if (codeInLink?.textContent) {
    // ゼロ幅スペースなどを除去
    return codeInLink.textContent.trim().replace(/[\u200B-\u200D\uFEFF]/g, '');
  }

  // パターン2: [class*="file-name"] > a > code
  const codeInFileName = header.querySelector('[class*="file-name"] code');
  if (codeInFileName?.textContent) {
    return codeInFileName.textContent.trim().replace(/[\u200B-\u200D\uFEFF]/g, '');
  }

  // パターン3: data-path を持つ子孫要素
  const childWithPath = header.querySelector('[data-path]');
  if (childWithPath) {
    return childWithPath.getAttribute('data-path');
  }

  return null;
}

/**
 * ファイルヘッダー要素かどうかを判定
 */
function isFileHeader(element: Element): boolean {
  // 旧UI: 特定のクラス名
  if (element.classList.contains('file-header') || element.classList.contains('file-info')) {
    return true;
  }

  // 新UI: DiffFileHeader-module__ プレフィックス
  const classList = Array.from(element.classList);
  if (classList.some((cls) => cls.startsWith('DiffFileHeader-module__'))) {
    return true;
  }

  // フォールバック: ファイル名を示す要素を含むか
  if (
    element.querySelector('[class*="file-name"]') ||
    element.querySelector('[class*="file-header"]') ||
    element.querySelector('h3 a code') ||
    element.querySelector('[class*="file-path"]')
  ) {
    return true;
  }

  return false;
}

/**
 * ボタンを挿入する適切な位置を見つける
 */
function findButtonInsertionPoint(header: Element): Element | null {
  // 旧UI: .file-actions, .file-header-actions
  const oldUIContainer =
    header.querySelector('.file-actions') || header.querySelector('.file-header-actions');
  if (oldUIContainer) {
    return oldUIContainer;
  }

  // 新UI: ボタンが並んでいる flex コンテナ
  // パターン1: [class*="container-flex-order"] の中の gap-2
  const newUIContainer = header.querySelector(
    '[class*="container-flex-order"] .d-flex.gap-2, [class*="DiffFileHeader"] .d-flex.gap-2'
  );
  if (newUIContainer) {
    return newUIContainer;
  }

  // パターン2: 最後の flex コンテナ
  const flexContainers = header.querySelectorAll('.d-flex');
  if (flexContainers.length > 0) {
    // 最後の flex コンテナを使う（通常、アクションボタンエリア）
    return flexContainers[flexContainers.length - 1];
  }

  return null;
}

// ファイル一覧の各ファイルにボタンを追加
function addCursorButtons() {
  // 旧UI と 新UI の両方に対応
  // 旧UI: .file-header[data-path], .file-info[data-path]
  // 新UI: [class*="DiffFileHeader-module__"]
  const selectors = [
    '.file-header[data-path]',
    '.file-info[data-path]',
    '[class*="DiffFileHeader-module__diff-file-header"]',
  ];

  const fileHeaders = document.querySelectorAll(selectors.join(', '));

  fileHeaders.forEach((header) => {
    // 既にボタンがある場合はスキップ
    if (header.querySelector('.cursor-opener-btn')) {
      return;
    }

    // ファイルヘッダーかどうか確認
    if (!isFileHeader(header)) {
      return;
    }

    // ファイルパスを取得
    const filePath = extractFilePath(header);
    if (!filePath) {
      return;
    }

    // ボタンを作成
    const button = createCursorButton(filePath);

    // 挿入位置を見つける
    const insertionPoint = findButtonInsertionPoint(header);
    if (insertionPoint) {
      // 既存のボタンの前に挿入
      insertionPoint.insertBefore(button, insertionPoint.firstChild);
    } else {
      // フォールバック: ヘッダーの末尾に追加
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

  // 旧UI と 新UI の両方のコンテナを監視
  const filesContainer =
    document.querySelector('#files') ||
    document.querySelector('.js-diff-progressive-container') ||
    document.querySelector('main') ||
    document.body;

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
