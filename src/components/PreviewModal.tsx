import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import type { PageItem, SourcePdf } from '../types';
import { renderPageToDataUrl } from '../utils/pdfService';

interface PreviewModalProps {
  pages: PageItem[];
  previewIndex: number | null;
  sourcesMap: Record<string, SourcePdf>;
  onClose: () => void;
  onChangeIndex: (newIndex: number) => void;
  onRotate: (uid: string) => void;
  onDelete: (uid: string) => void;
}

export const PreviewModal: React.FC<PreviewModalProps> = ({
  pages,
  previewIndex,
  sourcesMap,
  onClose,
  onChangeIndex,
  onRotate,
  onDelete,
}) => {
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const currentItem =
    previewIndex !== null && previewIndex >= 0 && previewIndex < pages.length
      ? pages[previewIndex]
      : null;

  useEffect(() => {
    if (!currentItem) {
      setImgUrl(null);
      return;
    }

    let cancelled = false;
    setLoading(true);

    renderPageToDataUrl(currentItem.sourceId, currentItem.pageIndex, 1.6)
      .then((url) => {
        if (!cancelled) {
          setImgUrl(url);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setImgUrl(null);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentItem?.sourceId, currentItem?.pageIndex]);

  useEffect(() => {
    if (previewIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && previewIndex > 0) {
        onChangeIndex(previewIndex - 1);
      } else if (e.key === 'ArrowRight' && previewIndex < pages.length - 1) {
        onChangeIndex(previewIndex + 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewIndex, pages.length, onClose, onChangeIndex]);

  if (previewIndex === null || !currentItem) return null;

  const source = sourcesMap[currentItem.sourceId];
  const rotationTransform =
    currentItem.rotation === 90 || currentItem.rotation === 270
      ? `rotate(${currentItem.rotation}deg) scale(0.75)`
      : `rotate(${currentItem.rotation}deg)`;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Xem chi tiết trang PDF"
      onClick={onClose}
    >
      <div
        className="modal-panel preview-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h3>
              Trang {previewIndex + 1} / {pages.length}
            </h3>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Nguồn: {source?.name ?? 'Không rõ'} — Trang gốc{' '}
              {currentItem.pageIndex + 1}
              {currentItem.rotation !== 0 ? ` • Xoay ${currentItem.rotation}°` : ''}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={previewIndex <= 0}
              onClick={() => onChangeIndex(previewIndex - 1)}
              title="Trang trước (Mũi tên trái)"
            >
              <ChevronLeft size={15} />
              Trước
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={previewIndex >= pages.length - 1}
              onClick={() => onChangeIndex(previewIndex + 1)}
              title="Trang sau (Mũi tên phải)"
            >
              Sau
              <ChevronRight size={15} />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onRotate(currentItem.uid)}
              title="Xoay 90°"
            >
              <RotateCw size={14} />
              Xoay
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost-danger"
              onClick={() => {
                onDelete(currentItem.uid);
                if (pages.length <= 1) {
                  onClose();
                } else if (previewIndex >= pages.length - 1) {
                  onChangeIndex(pages.length - 2);
                }
              }}
              title="Xóa trang này"
            >
              <Trash2 size={14} />
              Xóa
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={onClose}
              aria-label="Đóng"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="preview-canvas-wrap">
          {loading ? (
            <div style={{ color: '#e2e8f0', display: 'flex', gap: 8, alignItems: 'center' }}>
              <Loader2 size={20} className="spin" />
              Đang tải bản xem nét cao...
            </div>
          ) : imgUrl ? (
            <img
              src={imgUrl}
              alt={`Trang ${previewIndex + 1}`}
              className="preview-img"
              style={{ transform: rotationTransform }}
            />
          ) : (
            <div style={{ color: '#f87171' }}>Không thể hiển thị trang này.</div>
          )}
        </div>
      </div>
    </div>
  );
};
