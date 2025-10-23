import type { RepoMapping, StorageData } from './types';

const mappingsContainer = document.getElementById('mappings')!;
const addButton = document.getElementById('add-mapping')!;
const saveButton = document.getElementById('save')!;
const statusDiv = document.getElementById('status')!;

// ページ読み込み時に設定を読み込み
async function loadMappings() {
  const result = await chrome.storage.sync.get('repoMappings');
  const repoMappings: RepoMapping = (result as StorageData).repoMappings || {};

  mappingsContainer.innerHTML = '';

  // 既存のマッピングを表示
  Object.entries(repoMappings).forEach(([repo, path]) => {
    addMappingRow(repo, path);
  });

  // 空の場合は1行追加
  if (Object.keys(repoMappings).length === 0) {
    addMappingRow('', '');
  }
}

// マッピング行を追加
function addMappingRow(repo: string = '', path: string = '') {
  const row = document.createElement('div');
  row.className = 'mapping-item';

  row.innerHTML = `
    <input type="text" placeholder="owner/repo (例: octocat/Hello-World)" value="${repo}" class="repo-input">
    <input type="text" placeholder="/path/to/local/repo" value="${path}" class="path-input">
    <button class="remove-btn">削除</button>
  `;

  const removeBtn = row.querySelector('.remove-btn')!;
  removeBtn.addEventListener('click', () => {
    row.remove();
  });

  mappingsContainer.appendChild(row);
}

// マッピングを保存
async function saveMappings() {
  const rows = mappingsContainer.querySelectorAll('.mapping-item');
  const repoMappings: RepoMapping = {};

  rows.forEach((row) => {
    const repoInput = row.querySelector('.repo-input') as HTMLInputElement;
    const pathInput = row.querySelector('.path-input') as HTMLInputElement;

    const repo = repoInput.value.trim();
    const path = pathInput.value.trim();

    if (repo && path) {
      repoMappings[repo] = path;
    }
  });

  try {
    await chrome.storage.sync.set({ repoMappings });
    showStatus('保存しました！', 'success');
  } catch (error) {
    showStatus(
      `保存に失敗しました: ${error instanceof Error ? error.message : 'Unknown error'}`,
      'error'
    );
  }
}

// ステータスメッセージを表示
function showStatus(message: string, type: 'success' | 'error') {
  statusDiv.textContent = message;
  statusDiv.className = `status ${type}`;

  if (type === 'success') {
    setTimeout(() => {
      statusDiv.style.display = 'none';
    }, 3000);
  }
}

// イベントリスナー
addButton.addEventListener('click', () => {
  addMappingRow();
});

saveButton.addEventListener('click', saveMappings);

// 初期化
loadMappings();
