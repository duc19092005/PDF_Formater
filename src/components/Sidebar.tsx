import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  GripVertical,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import type { DragPayload, SourcePdf } from '../types';
import { renderPageToDataUrl } from '../utils/pdfService';

interface SidebarMiniPageProps {
  sourceId: string;
  pageIndex: number;
  onStartDrag: (payload: DragPayload) => void;
  onEndDrag: () => void;
}

const SidebarMiniPage: React.FC<SidebarMiniPageProps> = ({
  sourceId,
  pageIndex,
  onStartDrag,
  onEndDrag,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '140px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    renderPageToDataUrl(sourceId, pageIndex, 0.28)
      .then((url) => {
        if (!cancelled) setThumbUrl(url);
      })
      .catch(() => {
        // Ignore thumbnail failure cleanly in mini view
      });
    return () => {
      cancelled = true;
    };
  }, [visible, sourceId, pageIndex]);

  return (
    <div
      ref={ref}
      className="mini-page"
      draggable
      title={`Kéo trang ${pageIndex + 1} thả vào vị trí bất kỳ trên báo cáo`}
      onDragStart={(e) => {
        e.stopPropagation();
        const payload: DragPayload = {
          kind: 'source-page',
          sourceId,
          pageIndex,
        };
        e.dataTransfer.effectAllowed = 'copyMove';
        e.dataTransfer.setData('text/plain', JSON.stringify(payload));
        onStartDrag(payload);
      }}
      onDragEnd={onEndDrag}
    >
      <div className="mini-page-thumb">
        {thumbUrl ? (
          <img src={thumbUrl} alt={`Trang ${pageIndex + 1}`} />
        ) : (
          <span className="mini-page-placeholder">{pageIndex + 1}</span>
        )}
      </div>
      <span className="mini-page-num">{pageIndex + 1}</span>
    </div>
  );
};

interface SidebarProps {
  sources: SourcePdf[];
  baseSourceId: string | null;
  isLoadingFiles: boolean;
  onUploadToLibrary: (files: FileList | File[]) => void;
  onSetBaseSource: (sourceId: string) => void;
  onRemoveSource: (sourceId: string) => void;
  onStartDrag: (payload: DragPayload) => void;
  onEndDrag: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  sources,
  baseSourceId,
  isLoadingFiles,
  onUploadToLibrary,
  onSetBaseSource,
  onRemoveSource,
  onStartDrag,
  onEndDrag,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const seenSourceIdsRef = useRef<Set<string>>(new Set());
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [isDropActive, setIsDropActive] = useState(false);

  // Auto-expand newly uploaded non-base files, and auto-collapse the base file
  useEffect(() => {
    const newlyAdded: string[] = [];
    for (const src of sources) {
      if (!seenSourceIdsRef.current.has(src.id)) {
        seenSourceIdsRef.current.add(src.id);
        if (src.id !== baseSourceId) {
          newlyAdded.push(src.id);
        }
      }
    }

    setExpandedIds((prev) => {
      const next = new Set(prev);
      let changed = false;

      for (const id of newlyAdded) {
        if (!next.has(id)) {
          next.add(id);
          changed = true;
        }
      }

      if (baseSourceId && next.has(baseSourceId)) {
        next.delete(baseSourceId);
        changed = true;
      }

      return changed ? next : prev;
    });
  }, [sources, baseSourceId]);

  const toggleExpand = (sourceId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(sourceId)) next.delete(sourceId);
      else next.add(sourceId);
      return next;
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadToLibrary(e.target.files);
      e.target.value = '';
    }
  };

  const handleDropZone = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDropActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadToLibrary(e.dataTransfer.files);
    }
  };

  const baseSource = baseSourceId
    ? sources.find((s) => s.id === baseSourceId) ?? null
    : null;
  const insertSources = sources.filter((s) => s.id !== baseSourceId);

  const renderSourceGroup = (src: SourcePdf, isBase: boolean) => {
    const isExpanded = expandedIds.has(src.id);
    return (
      <div
        key={src.id}
        className={`source-group ${isBase ? 'is-base' : ''}`}
      >
        <div
          className="source-group-header"
          draggable
          title={
            isBase
              ? 'File nền tảng đang hiển thị bên phải • Bấm mũi tên để mở lại từng trang nếu cần'
              : 'Kéo thả vào báo cáo để chèn toàn bộ trang của file này'
          }
          onDragStart={(e) => {
            const payload: DragPayload = {
              kind: 'source-file',
              sourceId: src.id,
            };
            e.dataTransfer.effectAllowed = 'copyMove';
            e.dataTransfer.setData('text/plain', JSON.stringify(payload));
            onStartDrag(payload);
          }}
          onDragEnd={onEndDrag}
        >
          <button
            type="button"
            className="source-expand-btn"
            onClick={(e) => {
              e.stopPropagation();
              toggleExpand(src.id);
            }}
            aria-label={isExpanded ? 'Thu gọn' : 'Mở rộng'}
          >
            {isExpanded ? (
              <ChevronDown size={14} />
            ) : (
              <ChevronRight size={14} />
            )}
          </button>

          <span
            className="source-dot"
            style={{ backgroundColor: src.color }}
          />

          <span className="source-name" title={src.name}>
            {src.name}
          </span>

          {isBase ? (
            <span className="base-pill">Gốc</span>
          ) : (
            <button
              type="button"
              className={`set-base-btn ${baseSource ? 'hover-only' : 'prominent'}`}
              title="Đặt file này làm báo cáo gốc trên bảng sắp xếp"
              onClick={(e) => {
                e.stopPropagation();
                onSetBaseSource(src.id);
              }}
            >
              Đặt làm gốc
            </button>
          )}

          <span className="source-count-pill">{src.pageCount} tr</span>

          <span className="source-drag-grip" aria-hidden="true">
            <GripVertical size={13} />
          </span>

          <button
            type="button"
            className="source-remove-btn"
            title="Xóa file này khỏi kho"
            onClick={(e) => {
              e.stopPropagation();
              onRemoveSource(src.id);
            }}
          >
            <Trash2 size={13} />
          </button>
        </div>

        {isExpanded && (
          <div className="mini-page-grid">
            {Array.from({ length: src.pageCount }, (_, pageIdx) => (
              <SidebarMiniPage
                key={`${src.id}-${pageIdx}`}
                sourceId={src.id}
                pageIndex={pageIdx}
                onStartDrag={onStartDrag}
                onEndDrag={onEndDrag}
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      className="sidebar"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          setIsDropActive(false);
          onUploadToLibrary(e.dataTransfer.files);
        }
      }}
    >
      <div className="sidebar-top">
        <div className="sidebar-label-row">
          <span className="sidebar-title">Kho tài liệu</span>
          {isLoadingFiles && <Loader2 size={14} className="spin" />}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          multiple
          hidden
          onChange={handleFileChange}
        />

        <div
          className={`dropzone-compact ${isDropActive ? 'active' : ''}`}
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragEnter={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              e.stopPropagation();
              setIsDropActive(true);
            }
          }}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              e.stopPropagation();
              setIsDropActive(true);
            }
          }}
          onDragLeave={(e) => {
            e.stopPropagation();
            setIsDropActive(false);
          }}
          onDrop={handleDropZone}
        >
          <Plus size={15} />
          <span>Thêm file PDF vào kho</span>
        </div>
      </div>

      <div className="source-list">
        {sources.length === 0 ? (
          <div className="source-empty">
            Tải file PDF lên đây. Chọn <strong>Đặt làm gốc</strong> cho báo cáo
            chính, sau đó kéo từng trang của các file phụ thả vào giữa báo cáo.
          </div>
        ) : (
          <>
            {baseSource && (
              <div className="sidebar-section-block">
                <div className="sidebar-sublabel">File gốc</div>
                {renderSourceGroup(baseSource, true)}
              </div>
            )}

            <div className="sidebar-section-block">
              <div className="sidebar-sublabel">
                <span>Tài liệu chèn thêm</span>
                <span className="sublabel-count">{insertSources.length}</span>
              </div>

              {insertSources.length === 0 ? (
                <div className="source-empty-mini">
                  Chưa có file phụ nào. Bấm <strong>+ Thêm file PDF</strong> ở
                  trên để tải tài liệu cần chèn.
                </div>
              ) : (
                <div className="insert-sources-stack">
                  {insertSources.map((src) => renderSourceGroup(src, false))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
