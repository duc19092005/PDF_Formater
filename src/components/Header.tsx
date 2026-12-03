import React from 'react';
import { Download, FileStack, Loader2, Redo2, Undo2 } from 'lucide-react';

interface HeaderProps {
  totalPages: number;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  outputFilename: string;
  onOutputFilenameChange: (value: string) => void;
  onExport: () => void;
  isExporting: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  totalPages,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  outputFilename,
  onOutputFilenameChange,
  onExport,
  isExporting,
}) => {
  return (
    <header className="app-header">
      <div className="header-brand">
        <div className="brand-icon" aria-hidden="true">
          <FileStack size={18} />
        </div>
        <h1 className="brand-title">PDF Formatter</h1>
        <span className="badge-count">{totalPages} trang</span>
      </div>

      <div className="header-controls">
        <div className="history-group" role="group" aria-label="Lịch sử">
          <button
            type="button"
            className="btn-icon"
            onClick={onUndo}
            disabled={!canUndo}
            title="Hoàn tác (Ctrl+Z)"
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={onRedo}
            disabled={!canRedo}
            title="Làm lại (Ctrl+Y)"
          >
            <Redo2 size={15} />
          </button>
        </div>

        <div className="filename-wrap" title="Tên file PDF đầu ra">
          <input
            type="text"
            className="filename-input"
            value={outputFilename}
            onChange={(e) => onOutputFilenameChange(e.target.value)}
            placeholder="Bao_cao_hoan_chinh.pdf"
            aria-label="Tên file PDF đầu ra"
          />
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={onExport}
          disabled={totalPages === 0 || isExporting}
        >
          {isExporting ? (
            <>
              <Loader2 size={15} className="spin" />
              Đang xuất...
            </>
          ) : (
            <>
              <Download size={15} />
              Xuất PDF
            </>
          )}
        </button>
      </div>
    </header>
  );
};
