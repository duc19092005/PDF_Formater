import React, { useEffect, useRef, useState } from 'react';
import { Loader2, RotateCw, Trash2, ZoomIn } from 'lucide-react';
import type { DragPayload, PageItem, SourcePdf } from '../types';
import { renderPageToDataUrl } from '../utils/pdfService';

interface PageCardProps {
  item: PageItem;
  index: number;
  source: SourcePdf | undefined;
  isDragging: boolean;
  dropPosition: 'before' | 'after' | null;
  onPreview: (index: number) => void;
  onRotate: (uid: string) => void;
  onDelete: (uid: string) => void;
  onStartDrag: (payload: DragPayload) => void;
  onEndDrag: () => void;
  onHoverDropIndex: (dropIndex: number) => void;
  onDropAtIndex: (dropIndex: number, e: React.DragEvent<HTMLDivElement>) => void;
}

export const PageCard: React.FC<PageCardProps> = ({
  item,
  index,
  source,
  isDragging,
  dropPosition,
  onPreview,
  onRotate,
  onDelete,
  onStartDrag,
  onEndDrag,
  onHoverDropIndex,
  onDropAtIndex,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [thumbError, setThumbError] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    let cancelled = false;
    setThumbError(false);

    renderPageToDataUrl(item.sourceId, item.pageIndex, 0.45)
      .then((url) => {
        if (!cancelled) setThumbUrl(url);
      })
      .catch(() => {
        if (!cancelled) setThumbError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [isVisible, item.sourceId, item.pageIndex]);

  const computeDropIndex = (e: React.DragEvent<HTMLDivElement>): number => {
    const el = cardRef.current;
    if (!el) return index;
    const rect = el.getBoundingClientRect();
    const isLeftHalf = e.clientX < rect.left + rect.width / 2;
    return isLeftHalf ? index : index + 1;
  };

  const rotationTransform =
    item.rotation === 90 || item.rotation === 270
      ? `rotate(${item.rotation}deg) scale(0.72)`
      : `rotate(${item.rotation}deg)`;

  return (
    <div
      ref={cardRef}
      draggable
      onDragStart={(e) => {
        const payload: DragPayload = {
          kind: 'workspace-page',
          fromIndex: index,
        };
        e.dataTransfer.effectAllowed = 'copyMove';
        e.dataTransfer.setData('text/plain', JSON.stringify(payload));
        onStartDrag(payload);
      }}
      onDragEnd={onEndDrag}
      onDragEnter={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = isDragging ? 'move' : 'copy';
        onHoverDropIndex(computeDropIndex(e));
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onDropAtIndex(computeDropIndex(e), e);
      }}
      className={[
        'page-card',
        isDragging ? 'dragging' : '',
        dropPosition === 'before' ? 'drop-before' : '',
        dropPosition === 'after' ? 'drop-after' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        className="page-thumb-box"
        onClick={() => onPreview(index)}
        title="Kéo để đổi vị trí • Bấm để phóng to"
      >
        {thumbUrl ? (
          <img
            src={thumbUrl}
            alt={`Trang ${index + 1}`}
            className="page-thumb-img"
            style={{ transform: rotationTransform }}
          />
        ) : thumbError ? (
          <span className="page-thumb-loading">Lỗi hiển thị</span>
        ) : (
          <span className="page-thumb-loading">
            <Loader2 size={18} className="spin" />
          </span>
        )}

        {item.rotation !== 0 && (
          <span className="page-rotation-pill">{item.rotation}°</span>
        )}

        <div
          className="page-hover-actions"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="micro-btn"
            title="Phóng to"
            onClick={() => onPreview(index)}
          >
            <ZoomIn size={13} />
          </button>
          <button
            type="button"
            className="micro-btn"
            title="Xoay 90°"
            onClick={() => onRotate(item.uid)}
          >
            <RotateCw size={13} />
          </button>
          <button
            type="button"
            className="micro-btn danger"
            title="Xóa trang"
            onClick={() => onDelete(item.uid)}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      <div className="page-card-footer">
        <span className="page-num-label">{index + 1}</span>
        <span
          className="page-source-mini"
          title={`${source?.name ?? 'PDF'} (trang gốc ${item.pageIndex + 1})`}
        >
          <span
            className="source-dot"
            style={{ backgroundColor: source?.color ?? '#64748b' }}
          />
          <span className="page-source-name">{source?.name ?? 'PDF'}</span>
        </span>
      </div>
    </div>
  );
};
