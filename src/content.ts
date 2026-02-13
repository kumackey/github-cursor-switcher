import type { OpenInTerminalMessage, RepoMapping } from './types';

/**
 * ブランチ名を取得（旧UI・新UI両対応）
 * PR の head ブランチ（レビュー対象）を返す
 */
function extractBranchName(): string {
  // 旧UI: .head-ref クラス
  const headRefElement = document.querySelector('.head-ref') as HTMLElement | null;
  if (headRefElement?.textContent?.trim()) {
    return headRefElement.textContent.trim();
  }

  // 新UI: prc-BranchName または PullRequestHeaderSummary-module__truncateBranch を含むクラス
  const branchNameSelectors = [
    '[class*="prc-BranchName"]',
    '[class*="truncateBranch"]',
    '[class*="BranchName"]',
  ];

  const branches: string[] = [];
  const commonBaseBranches = ['main', 'master', 'develop', 'development', 'staging'];

  for (const selector of branchNameSelectors) {
    const elements = Array.from(document.querySelectorAll(selector));
    for (const element of elements) {
      const text = element.textContent?.trim();
      // ブランチ名らしい文字列（空でない、長すぎない）
      if (text && text.length > 0 && text.length < 200 && !text.includes('\n')) {
        // PRタイトルや他の要素を除外
        // ブランチ名は通常、a タグ内に含まれる
        const isInLink = element.closest('a[href*="/tree/"]');
        if (isInLink && !branches.includes(text)) {
          branches.push(text);
        }
      }
    }
  }

  // ブランチが見つかった場合
  if (branches.length > 0) {
    // 一般的な base ブランチ名を除外
    const headBranches = branches.filter((b) => !commonBaseBranches.includes(b));

    // base 以外のブランチがあればそれを返す（head ブランチ）
    if (headBranches.length > 0) {
      return headBranches[0];
    }

    // すべてが base ブランチ名の場合は最初のものを返す
    return branches[0];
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
 * ファイルパスから不可視文字を除去
 */
function cleanFilePath(path: string): string {
  return (
    path
      .trim()
      // ゼロ幅スペース、制御文字を除去
      .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, '')
      // その他の制御文字を除去 (C0: 0x00-0x1F, DEL+C1: 0x7F-0x9F)
      .replace(new RegExp('[\\x00-\\x1f\\x7f-\\x9f]', 'g'), '')
  );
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
    return cleanFilePath(dataPath);
  }

  // 新UI: <code> タグ内のファイルパス
  // パターン1: h3 > a > code
  const codeInLink = header.querySelector('h3 a code');
  if (codeInLink?.textContent) {
    return cleanFilePath(codeInLink.textContent);
  }

  // パターン2: [class*="file-name"] > a > code
  const codeInFileName = header.querySelector('[class*="file-name"] code');
  if (codeInFileName?.textContent) {
    return cleanFilePath(codeInFileName.textContent);
  }

  // パターン3: data-path を持つ子孫要素
  const childWithPath = header.querySelector('[data-path]');
  if (childWithPath) {
    const path = childWithPath.getAttribute('data-path');
    return path ? cleanFilePath(path) : null;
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
function addTerminalButtons() {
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
    if (header.querySelector('.terminal-opener-btn')) {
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
    const button = createTerminalButton(filePath);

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

// Terminal ボタンを作成
function createTerminalButton(filePath: string): HTMLElement {
  const button = document.createElement('button');
  button.className = 'btn btn-sm terminal-opener-btn';
  button.textContent = '💻 Terminal';
  button.title = 'Open in Terminal';
  button.style.marginRight = '4px';

  button.addEventListener('click', async (e) => {
    e.preventDefault();
    e.stopPropagation();

    button.disabled = true;
    button.textContent = '⏳ Opening...';

    try {
      await openInTerminal(filePath);
      button.textContent = '✅ Opened';
      setTimeout(() => {
        button.textContent = '💻 Terminal';
        button.disabled = false;
      }, 2000);
    } catch (error) {
      console.error('Failed to open in Terminal:', error);
      button.textContent = '❌ Failed';
      alert(
        `ターミナルで開けませんでした: ${error instanceof Error ? error.message : 'Unknown error'}\n\n設定画面でリポジトリマッピングを確認してください。`
      );
      setTimeout(() => {
        button.textContent = '💻 Terminal';
        button.disabled = false;
      }, 2000);
    }
  });

  return button;
}

// ターミナルでファイルを開く
async function openInTerminal(filePath: string) {
  const prInfo = getPRInfo();

  // ブランチ名チェック
  if (!prInfo.branch) {
    throw new Error('ブランチ名を取得できませんでした。ページを再読み込みしてください。');
  }

  // リポジトリマッピングを取得
  let repoMappings: RepoMapping = {};
  try {
    if (!chrome.storage?.sync) {
      throw new Error(
        'Chrome Storage API が利用できません。拡張機能を再インストールしてください。'
      );
    }
    const result = await chrome.storage.sync.get('repoMappings');
    repoMappings = result.repoMappings || {};
  } catch (error) {
    throw new Error(
      `設定の読み込みに失敗しました: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }

  const repoKey = `${prInfo.owner}/${prInfo.repo}`;
  const localPath = repoMappings[repoKey];

  if (!localPath) {
    throw new Error(
      `リポジトリ "${repoKey}" のローカルパスが設定されていません。\n拡張機能の設定画面で追加してください。`
    );
  }

  // Background script 経由で Native Host を呼び出し
  const prUrl = `https://github.com/${prInfo.owner}/${prInfo.repo}/pull/${prInfo.prNumber}`;
  const message: OpenInTerminalMessage = {
    action: 'openInTerminal',
    repoPath: localPath,
    branch: prInfo.branch,
    filePath: filePath,
    owner: prInfo.owner,
    repo: prInfo.repo,
    prUrl: prUrl,
  };

  const response = await chrome.runtime.sendMessage(message);

  if (!response.success) {
    throw new Error(response.error || 'Unknown error');
  }
}

// ページ読み込み時とDOM変更時にボタンを追加
function init() {
  addTerminalButtons();

  // DOM変更を監視（動的に読み込まれるファイルに対応）
  const observer = new MutationObserver(() => {
    addTerminalButtons();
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
