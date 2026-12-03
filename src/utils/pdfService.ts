import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, type PDFPage, degrees } from 'pdf-lib';
import type { PageItem, SourcePdf } from '../types';
import { parsePageRange } from './pageRange';

export { parsePageRange };

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export const SOURCE_COLORS = [
  '#2563eb', // blue
  '#059669', // emerald
  '#d97706', // amber
  '#7c3aed', // violet
  '#db2777', // pink
  '#0891b2', // cyan
  '#ea580c', // orange
  '#4f46e5', // indigo
];

const pdfProxyCache = new Map<string, PDFDocumentProxy>();
const renderDataUrlCache = new Map<string, string>();
const inFlightRenders = new Map<string, Promise<string>>();

export function createUid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function loadPdfFile(file: File, color: string): Promise<SourcePdf> {
  const isPdfExtension = file.name.toLowerCase().endsWith('.pdf');
  const isPdfMime = file.type === 'application/pdf' || file.type === '';
  if (!isPdfExtension && !isPdfMime) {
    throw new Error(`"${file.name}" không phải file PDF.`);
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (bytes.length === 0) {
    throw new Error(`File "${file.name}" bị rỗng.`);
  }

  let proxy: PDFDocumentProxy;
  try {
    // Always pass bytes.slice() so pdfjs worker transfer never detaches source bytes.
    const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
    proxy = await loadingTask.promise;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.toLowerCase().includes('password')) {
      throw new Error(
        `File "${file.name}" đang đặt mật khẩu bảo vệ. Hãy mở khóa trước khi tải lên.`,
      );
    }
    throw new Error(
      `Không thể đọc file "${file.name}" (file có thể bị hỏng hoặc không đúng định dạng PDF).`,
    );
  }

  const id = createUid('src');
  pdfProxyCache.set(id, proxy);

  return {
    id,
    name: file.name,
    bytes,
    pageCount: proxy.numPages,
    color,
    size: file.size,
  };
}

export async function renderPageToDataUrl(
  sourceId: string,
  pageIndex: number,
  scale = 0.45,
): Promise<string> {
  const cacheKey = `${sourceId}:${pageIndex}:${scale}`;
  const cached = renderDataUrlCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const existingTask = inFlightRenders.get(cacheKey);
  if (existingTask) {
    return existingTask;
  }

  const proxy = pdfProxyCache.get(sourceId);
  if (!proxy) {
    throw new Error('Không tìm thấy dữ liệu PDF gốc để hiển thị trang.');
  }

  const task = (async () => {
    const page = await proxy.getPage(pageIndex + 1);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không khởi tạo được Canvas 2D.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    const dataUrl = canvas.toDataURL('image/png');
    renderDataUrlCache.set(cacheKey, dataUrl);
    return dataUrl;
  })();

  inFlightRenders.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inFlightRenders.delete(cacheKey);
  }
}

export function releaseSourceCache(sourceId: string): void {
  const proxy = pdfProxyCache.get(sourceId);
  if (proxy) {
    void proxy.destroy();
    pdfProxyCache.delete(sourceId);
  }

  const prefix = `${sourceId}:`;
  for (const key of renderDataUrlCache.keys()) {
    if (key.startsWith(prefix)) {
      renderDataUrlCache.delete(key);
    }
  }
}

export async function exportMergedPdf(
  sources: Record<string, SourcePdf>,
  pages: PageItem[],
): Promise<Uint8Array> {
  if (pages.length === 0) {
    throw new Error('Chưa có trang nào trong danh sách xuất.');
  }

  const slotsBySource = new Map<
    string,
    Array<{ outSlot: number; pageIndex: number }>
  >();

  for (let i = 0; i < pages.length; i += 1) {
    const item = pages[i];
    if (!sources[item.sourceId]) {
      throw new Error('Thiếu file nguồn cho một trang trong danh sách.');
    }
    let list = slotsBySource.get(item.sourceId);
    if (!list) {
      list = [];
      slotsBySource.set(item.sourceId, list);
    }
    list.push({ outSlot: i, pageIndex: item.pageIndex });
  }

  const outDoc = await PDFDocument.create();
  const copiedBySlot: PDFPage[] = new Array(pages.length);

  for (const [sourceId, entries] of slotsBySource.entries()) {
    const source = sources[sourceId];
    const srcDoc = await PDFDocument.load(source.bytes, {
      ignoreEncryption: true,
    });
    const copiedPages = await outDoc.copyPages(
      srcDoc,
      entries.map((entry) => entry.pageIndex),
    );
    for (let k = 0; k < entries.length; k += 1) {
      copiedBySlot[entries[k].outSlot] = copiedPages[k];
    }
  }

  for (let i = 0; i < pages.length; i += 1) {
    const copiedPage = copiedBySlot[i];
    const rotation = pages[i].rotation;
    if (rotation !== 0) {
      const existingAngle = copiedPage.getRotation().angle;
      copiedPage.setRotation(degrees((existingAngle + rotation) % 360));
    }
    outDoc.addPage(copiedPage);
  }

  return outDoc.save({ useObjectStreams: true });
}

export function downloadPdfBytes(bytes: Uint8Array, filename: string): void {
  const cleanName = filename.trim() || 'Bao_cao_hoan_chinh.pdf';
  const finalName = cleanName.toLowerCase().endsWith('.pdf')
    ? cleanName
    : `${cleanName}.pdf`;

  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = finalName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
