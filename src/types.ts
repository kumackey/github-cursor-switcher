// リポジトリマッピングの型定義
export interface RepoMapping {
  [key: string]: string; // "owner/repo" -> "/local/path"
}

// Native Messaging のメッセージ型
export interface OpenInCursorMessage {
  action: 'openInCursor';
  repoPath: string;
  branch: string;
  filePath?: string;
}

export interface NativeResponse {
  success: boolean;
  error?: string;
}

// Chrome Storage の型
export interface StorageData {
  repoMappings?: RepoMapping;
}
