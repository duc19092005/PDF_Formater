export type Rotation = 0 | 90 | 180 | 270;

export interface SourcePdf {
  id: string;
  name: string;
  bytes: Uint8Array;
  pageCount: number;
  color: string;
  size: number;
}

export interface PageItem {
  uid: string;
  sourceId: string;
  pageIndex: number; // 0-based index within SourcePdf
  rotation: Rotation;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export type DragPayload =
  | { kind: 'workspace-page'; fromIndex: number }
  | { kind: 'source-page'; sourceId: string; pageIndex: number }
  | { kind: 'source-file'; sourceId: string };
