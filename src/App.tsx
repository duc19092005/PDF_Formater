import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileUp, RotateCcw, UploadCloud } from 'lucide-react';
import { Header } from './components/Header';
import { PageCard } from './components/PageCard';
import { PreviewModal } from './components/PreviewModal';
import { Sidebar } from './components/Sidebar';
import type {
  DragPayload,
  PageItem,
  Rotation,
  SourcePdf,
  ToastMessage,
} from './types';
import {
  SOURCE_COLORS,
  createUid,
  downloadPdfBytes,
  exportMergedPdf,
  loadPdfFile,
  releaseSourceCache,
} from './utils/pdfService';

const MAX_HISTORY = 30;

interface HistoryState {
  past: PageItem[][];
  present: PageItem[];
  future: PageItem[][];
}

function nextRotation(rot: Rotation): Rotation {
  return ((rot + 90) % 360) as Rotation;
}

export function App() {
  const [sources, setSources] = useState<SourcePdf[]>([]);
  const [baseSourceId, setBaseSourceId] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    present: [],
    future: [],
  });
  const [outputFilename, setOutputFilename] = useState('Bao_cao_hoan_chinh.pdf');
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  const [activeDrag, setActiveDrag] = useState<DragPayload | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [isEmptyCanvasDragOver, setIsEmptyCanvasDragOver] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dragPayloadRef = useRef<DragPayload | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const colorCounterRef = useRef(0);
  const emptyUploadRef = useRef<HTMLInputElement | null>(null);

  const pages = history.present;

  const sourcesMap = useMemo(() => {
    const map: Record<string, SourcePdf> = {};
    for (const s of sources) {
      map[s.id] = s;
    }
    return map;
  }, [sources]);

  const addToast = useCallback(
    (type: ToastMessage['type'], text: string) => {
      const id = createUid('toast');
      setToasts((prev) => [...prev, { id, type, text }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [],
  );

  const commitPages = useCallback(
    (updater: (prevPages: PageItem[]) => PageItem[]) => {
      setHistory((prev) => {
        const nextPresent = updater(prev.present);
        const nextPast = [...prev.past, prev.present].slice(-MAX_HISTORY);
        return {
          past: nextPast,
          present: nextPresent,
          future: [],
        };
      });
    },
    [],
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future].slice(0, MAX_HISTORY),
      };
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      return {
        past: [...prev.past, prev.present].slice(-MAX_HISTORY),
        present: next,
        future: prev.future.slice(1),
      };
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (isEditingInput) return;

      const isMod = e.ctrlKey || e.metaKey;
      if (!isMod) return;

      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        e.key.toLowerCase() === 'y' ||
        (e.key.toLowerCase() === 'z' && e.shiftKey)
      ) {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo]);

  const loadFilesIntoSources = useCallback(
    async (fileList: FileList | File[]): Promise<SourcePdf[]> => {
      const files = Array.from(fileList);
      if (files.length === 0) return [];

      setIsLoadingFiles(true);
      const loaded: SourcePdf[] = [];

      for (const file of files) {
        const color =
          SOURCE_COLORS[colorCounterRef.current % SOURCE_COLORS.length];
        colorCounterRef.current += 1;

        try {
          const src = await loadPdfFile(file, color);
          loaded.push(src);
        } catch (err: unknown) {
          const msg =
            err instanceof Error
              ? err.message
              : `Không thể tải file "${file.name}".`;
          addToast('error', msg);
        }
      }

      if (loaded.length > 0) {
        setSources((prev) => [...prev, ...loaded]);
      }
      setIsLoadingFiles(false);
      return loaded;
    },
    [addToast],
  );

  // Sidebar upload adds ONLY to library (never auto-appends to end of workspace)
  const handleUploadToLibrary = useCallback(
    async (fileList: FileList | File[]) => {
      const loaded = await loadFilesIntoSources(fileList);
      if (loaded.length > 0) {
        addToast(
          'success',
          `Đã thêm ${loaded.length} file vào kho. Kéo thả trang hoặc file sang phải để chèn.`,
        );
      }
    },
    [loadFilesIntoSources, addToast],
  );

  // Empty canvas upload/drop starts the report directly on the canvas
  const handleStartReportWithFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const loaded = await loadFilesIntoSources(fileList);
      if (loaded.length === 0) return;

      const items: PageItem[] = [];
      for (const src of loaded) {
        for (let i = 0; i < src.pageCount; i += 1) {
          items.push({
            uid: createUid('pg'),
            sourceId: src.id,
            pageIndex: i,
            rotation: 0,
          });
        }
      }
      setBaseSourceId(loaded[0].id);
      commitPages((prev) => [...prev, ...items]);
      addToast(
        'success',
        `Đã đặt "${loaded[0].name}" làm file gốc (${items.length} trang).`,
      );
    },
    [loadFilesIntoSources, commitPages, addToast],
  );

  const handleSetBaseSource = useCallback(
    (sourceId: string) => {
      const src = sourcesMap[sourceId];
      if (!src) return;

      const items: PageItem[] = Array.from(
        { length: src.pageCount },
        (_, pageIndex) => ({
          uid: createUid('pg'),
          sourceId: src.id,
          pageIndex,
          rotation: 0,
        }),
      );
      setBaseSourceId(src.id);
      commitPages(() => items);
      addToast(
        'success',
        `Đã đặt "${src.name}" làm file gốc (${items.length} trang).`,
      );
    },
    [sourcesMap, commitPages, addToast],
  );

  const handleRemoveSource = (sourceId: string) => {
    const src = sourcesMap[sourceId];
    setSources((prev) => prev.filter((s) => s.id !== sourceId));
    if (sourceId === baseSourceId) {
      setBaseSourceId(null);
    }
    commitPages((prev) => prev.filter((p) => p.sourceId !== sourceId));
    releaseSourceCache(sourceId);
    if (src) {
      addToast('info', `Đã xóa "${src.name}".`);
    }
  };

  const handleRotateOne = (uid: string) => {
    commitPages((prev) =>
      prev.map((p) =>
        p.uid === uid ? { ...p, rotation: nextRotation(p.rotation) } : p,
      ),
    );
  };

  const handleDeleteOne = (uid: string) => {
    commitPages((prev) => prev.filter((p) => p.uid !== uid));
  };

  const handleClearWorkspace = () => {
    if (pages.length === 0 && baseSourceId === null) return;
    setBaseSourceId(null);
    commitPages(() => []);
  };

  const handleStartDrag = (payload: DragPayload) => {
    dragPayloadRef.current = payload;
    setActiveDrag(payload);
  };

  const handleEndDrag = () => {
    dragPayloadRef.current = null;
    setActiveDrag(null);
    setDropIndex(null);
    setIsEmptyCanvasDragOver(false);
  };

  // Resolve exact grid insertion slot even when cursor hovers over gaps between cards
  const resolveGridDropIndex = (clientX: number, clientY: number): number => {
    const gridEl = gridRef.current;
    if (!gridEl || pages.length === 0) return 0;

    const children = Array.from(gridEl.children) as HTMLElement[];
    if (children.length === 0) return 0;

    let matchingRowFound = false;
    for (let i = 0; i < children.length; i += 1) {
      const rect = children[i].getBoundingClientRect();
      const inRow = clientY >= rect.top - 16 && clientY <= rect.bottom + 16;
      if (inRow) {
        matchingRowFound = true;
        const midX = rect.left + rect.width / 2;
        if (clientX < midX) {
          return i;
        }
      } else if (matchingRowFound) {
        // Cursor was to the right of the last card in the matched row
        return i;
      }
    }

    if (matchingRowFound) {
      return children.length;
    }

    const firstRect = children[0].getBoundingClientRect();
    if (clientY < firstRect.top) {
      return 0;
    }
    return children.length;
  };

  const handleDropAtIndex = async (
    targetIndex: number,
    e: React.DragEvent<HTMLElement>,
  ) => {
    e.preventDefault();
    e.stopPropagation();

    let payload = dragPayloadRef.current;
    if (!payload) {
      const raw = e.dataTransfer?.getData('text/plain');
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as Partial<DragPayload>;
          if (
            parsed &&
            (parsed.kind === 'workspace-page' ||
              parsed.kind === 'source-page' ||
              parsed.kind === 'source-file')
          ) {
            payload = parsed as DragPayload;
          }
        } catch {
          // Ignore non-JSON plain text
        }
      }
    }
    const droppedFiles = e.dataTransfer?.files;

    handleEndDrag();

    // Case 1: Internal drag (workspace page, sidebar single page, or sidebar whole file)
    if (payload) {
      if (payload.kind === 'workspace-page') {
        const { fromIndex } = payload;
        if (targetIndex === fromIndex || targetIndex === fromIndex + 1) {
          return;
        }
        commitPages((prev) => {
          const next = [...prev];
          const [moved] = next.splice(fromIndex, 1);
          if (!moved) return prev;
          const insertAt = fromIndex < targetIndex ? targetIndex - 1 : targetIndex;
          const safeAt = Math.min(Math.max(0, insertAt), next.length);
          next.splice(safeAt, 0, moved);
          return next;
        });
        return;
      }

      if (payload.kind === 'source-page') {
        const newItem: PageItem = {
          uid: createUid('pg'),
          sourceId: payload.sourceId,
          pageIndex: payload.pageIndex,
          rotation: 0,
        };
        commitPages((prev) => {
          const next = [...prev];
          const safeAt = Math.min(Math.max(0, targetIndex), next.length);
          next.splice(safeAt, 0, newItem);
          return next;
        });
        return;
      }

      if (payload.kind === 'source-file') {
        const src = sourcesMap[payload.sourceId];
        if (!src) return;
        const wasEmpty = pages.length === 0;
        const newItems: PageItem[] = Array.from(
          { length: src.pageCount },
          (_, pageIndex) => ({
            uid: createUid('pg'),
            sourceId: src.id,
            pageIndex,
            rotation: 0,
          }),
        );
        if (wasEmpty) {
          setBaseSourceId(src.id);
        }
        commitPages((prev) => {
          const next = [...prev];
          const safeAt = Math.min(Math.max(0, targetIndex), next.length);
          next.splice(safeAt, 0, ...newItems);
          return next;
        });
        addToast(
          'success',
          wasEmpty
            ? `Đã đặt "${src.name}" làm file gốc (${newItems.length} trang).`
            : `Đã chèn ${newItems.length} trang từ "${src.name}" vào vị trí #${Math.min(targetIndex + 1, pages.length + 1)}.`,
        );
        return;
      }
    }

    // Case 2: External OS PDF file(s) dropped right onto a gap/position in the canvas
    if (droppedFiles && droppedFiles.length > 0) {
      const loaded = await loadFilesIntoSources(droppedFiles);
      if (loaded.length === 0) return;

      const wasEmpty = pages.length === 0;
      const newItems: PageItem[] = [];
      for (const src of loaded) {
        for (let i = 0; i < src.pageCount; i += 1) {
          newItems.push({
            uid: createUid('pg'),
            sourceId: src.id,
            pageIndex: i,
            rotation: 0,
          });
        }
      }
      if (wasEmpty) {
        setBaseSourceId(loaded[0].id);
      }
      commitPages((prev) => {
        const next = [...prev];
        const safeAt = Math.min(Math.max(0, targetIndex), next.length);
        next.splice(safeAt, 0, ...newItems);
        return next;
      });
      addToast(
        'success',
        wasEmpty
          ? `Đã đặt "${loaded[0].name}" làm file gốc (${newItems.length} trang).`
          : `Đã chèn ${newItems.length} trang vào vị trí #${Math.min(targetIndex + 1, pages.length + 1)}.`,
      );
    }
  };

  const handleExport = async () => {
    if (pages.length === 0) return;
    setIsExporting(true);
    try {
      const bytes = await exportMergedPdf(sourcesMap, pages);
      downloadPdfBytes(bytes, outputFilename);
      addToast('success', `Đã xuất file PDF (${pages.length} trang)!`);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Có lỗi xảy ra khi xuất PDF.';
      addToast('error', msg);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="app-shell">
      <Header
        totalPages={pages.length}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        outputFilename={outputFilename}
        onOutputFilenameChange={setOutputFilename}
        onExport={handleExport}
        isExporting={isExporting}
      />

      <div className="app-body">
        <Sidebar
          sources={sources}
          baseSourceId={baseSourceId}
          isLoadingFiles={isLoadingFiles}
          onUploadToLibrary={handleUploadToLibrary}
          onSetBaseSource={handleSetBaseSource}
          onRemoveSource={handleRemoveSource}
          onStartDrag={handleStartDrag}
          onEndDrag={handleEndDrag}
        />

        <main
          className="workspace"
          onDragEnter={(e) => {
            e.preventDefault();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (e.dataTransfer) {
              e.dataTransfer.dropEffect =
                dragPayloadRef.current?.kind === 'workspace-page'
                  ? 'move'
                  : 'copy';
            }
            if (pages.length === 0) {
              setIsEmptyCanvasDragOver(true);
            } else {
              setDropIndex(resolveGridDropIndex(e.clientX, e.clientY));
            }
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setDropIndex(null);
              setIsEmptyCanvasDragOver(false);
            }
          }}
          onDrop={(e) => {
            if (pages.length === 0) {
              void handleDropAtIndex(0, e);
            } else {
              const target =
                dropIndex !== null
                  ? dropIndex
                  : resolveGridDropIndex(e.clientX, e.clientY);
              void handleDropAtIndex(target, e);
            }
          }}
        >
          {pages.length === 0 ? (
            <div
              className={`empty-canvas ${isEmptyCanvasDragOver ? 'drag-active' : ''}`}
            >
              <div className="empty-card">
                <UploadCloud size={38} color="#2563eb" />
                <h2>Kéo thả file PDF báo cáo vào đây</h2>
                <p>
                  Hoặc tải các file vào <strong>Kho file PDF</strong> bên trái
                  rồi kéo từng trang / cả file thả vào đúng vị trí bạn muốn.
                </p>

                <input
                  ref={emptyUploadRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  multiple
                  hidden
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      void handleStartReportWithFiles(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => emptyUploadRef.current?.click()}
                >
                  <FileUp size={16} />
                  Chọn file báo cáo mở đầu
                </button>
              </div>
            </div>
          ) : (
            <div className="workspace-scroll">
              <div className="canvas-hint-bar">
                <span>
                  Kéo thả trang để đổi chỗ • Kéo trang hoặc file từ cột trái
                  thả vào khe giữa các trang
                </span>
                <button
                  type="button"
                  className="btn-clear-subtle"
                  onClick={handleClearWorkspace}
                >
                  <RotateCcw size={13} />
                  Xóa hết
                </button>
              </div>

              <div ref={gridRef} className="page-grid">
                {pages.map((item, idx) => {
                  const effectiveDropIndex =
                    activeDrag?.kind === 'workspace-page' &&
                    (dropIndex === activeDrag.fromIndex ||
                      dropIndex === activeDrag.fromIndex + 1)
                      ? null
                      : dropIndex;

                  let cardDropPos: 'before' | 'after' | null = null;
                  if (effectiveDropIndex === idx) {
                    cardDropPos = 'before';
                  } else if (
                    idx === pages.length - 1 &&
                    effectiveDropIndex === pages.length
                  ) {
                    cardDropPos = 'after';
                  }

                  const isDraggingThis =
                    activeDrag?.kind === 'workspace-page' &&
                    activeDrag.fromIndex === idx;

                  return (
                    <PageCard
                      key={item.uid}
                      item={item}
                      index={idx}
                      source={sourcesMap[item.sourceId]}
                      isDragging={isDraggingThis}
                      dropPosition={cardDropPos}
                      onPreview={setPreviewIndex}
                      onRotate={handleRotateOne}
                      onDelete={handleDeleteOne}
                      onStartDrag={handleStartDrag}
                      onEndDrag={handleEndDrag}
                      onHoverDropIndex={(targetIdx) => setDropIndex(targetIdx)}
                      onDropAtIndex={handleDropAtIndex}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      <PreviewModal
        pages={pages}
        previewIndex={previewIndex}
        sourcesMap={sourcesMap}
        onClose={() => setPreviewIndex(null)}
        onChangeIndex={setPreviewIndex}
        onRotate={handleRotateOne}
        onDelete={handleDeleteOne}
      />

      {toasts.length > 0 && (
        <div className="toast-container" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast ${toast.type}`}>
              {toast.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
