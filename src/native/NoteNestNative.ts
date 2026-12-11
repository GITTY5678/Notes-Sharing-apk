import { NativeModules } from 'react-native';

export interface DbExecuteResult {
  rowsAffected: number;
  lastInsertRowId: number;
}

export interface PickedDocumentResult {
  cancelled: boolean;
  localPath?: string;
  uri?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  pageCount?: number;
}

export interface OfflineSaveResult {
  localPath: string;
  uri: string;
  fileSize: number;
}

export interface RenderedPdfPage {
  uri: string;
  pageCount: number;
  width: number;
  height: number;
}

export interface StorageInfo {
  freeBytes: number;
  offlineBytes: number;
  offlineCount: number;
}

export interface ExtractedPdfText {
  text: string;
  pageCount: number;
  isScanned: boolean;
}

interface NativeBridgeSpec {
  dbExecute(sql: string, params: unknown[]): Promise<DbExecuteResult>;
  dbExecuteBatch(statements: Array<{ sql: string; params?: unknown[] }>): Promise<boolean>;
  dbQuery<T = Record<string, unknown>>(sql: string, params: unknown[]): Promise<T[]>;
  secureSet(key: string, value: string): Promise<boolean>;
  secureGet(key: string): Promise<string | null>;
  secureDelete(key: string): Promise<boolean>;
  pickDocument(mimeTypes?: string[]): Promise<PickedDocumentResult>;
  saveOfflineFile(
    noteId: string,
    sourcePath: string | null,
    title: string,
    subtitle: string,
    contentText: string
  ): Promise<OfflineSaveResult>;
  renderPdfPage(filePath: string, pageIndex: number): Promise<RenderedPdfPage>;
  deleteFile(filePath: string): Promise<boolean>;
  fileExists(filePath: string): Promise<boolean>;
  getStorageInfo(): Promise<StorageInfo>;
  readFileAsBase64(filePath: string): Promise<string>;
  downloadUrlToFile(url: string, noteId: string, fileName: string): Promise<OfflineSaveResult>;
  extractPdfText(filePath: string): Promise<ExtractedPdfText>;
  extractDocumentText(filePath: string, mimeType: string): Promise<ExtractedPdfText>;
}

const rawNative = NativeModules.NoteNestNative as NativeBridgeSpec | undefined;

// Fallback in-memory mock for Jest test environments where Android native bridge is absent
const memSecure = new Map<string, string>();

const fallbackBridge: NativeBridgeSpec = {
  async dbExecute() {
    return { rowsAffected: 0, lastInsertRowId: -1 };
  },
  async dbExecuteBatch() {
    return true;
  },
  async dbQuery() {
    return [];
  },
  async secureSet(key, value) {
    memSecure.set(key, value);
    return true;
  },
  async secureGet(key) {
    return memSecure.get(key) ?? null;
  },
  async secureDelete(key) {
    memSecure.delete(key);
    return true;
  },
  async pickDocument() {
    return { cancelled: true };
  },
  async saveOfflineFile(noteId) {
    return { localPath: `/mock/${noteId}.pdf`, uri: `file:///mock/${noteId}.pdf`, fileSize: 120400 };
  },
  async renderPdfPage() {
    throw new Error('PDF rendering unavailable in test mock');
  },
  async deleteFile() {
    return true;
  },
  async fileExists() {
    return false;
  },
  async getStorageInfo() {
    return { freeBytes: 1_288_490_188, offlineBytes: 0, offlineCount: 0 };
  },
  async readFileAsBase64() {
    return '';
  },
  async downloadUrlToFile(url, noteId) {
    return { localPath: `/mock/${noteId}.pdf`, uri: url, fileSize: 120400 };
  },
  async extractPdfText() {
    return { text: '', pageCount: 0, isScanned: true };
  },
  async extractDocumentText() {
    return { text: '', pageCount: 0, isScanned: true };
  },
};

export const NoteNestNative: NativeBridgeSpec = rawNative ?? fallbackBridge;
export const isNativeAvailable = Boolean(rawNative);
