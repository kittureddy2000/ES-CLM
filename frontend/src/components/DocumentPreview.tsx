import { useState } from 'react';
import {
  XMarkIcon,
  ArrowsPointingOutIcon,
  ArrowsPointingInIcon,
  ArrowDownTrayIcon,
  DocumentIcon,
} from '@heroicons/react/24/outline';

interface DocumentPreviewProps {
  documentUrl: string;
  filename: string;
  onClose?: () => void;
}

export function DocumentPreview({ documentUrl, filename, onClose }: DocumentPreviewProps) {
  const [isOpen, setIsOpen] = useState(!onClose);  // If onClose provided, start open (external control)
  const [isFullscreen, setIsFullscreen] = useState(false);

  const extension = filename.split('.').pop()?.toLowerCase() || '';
  const isPdf = extension === 'pdf';
  const isDocx = extension === 'docx' || extension === 'doc';

  const getFileTypeBadge = () => {
    const badgeColors: Record<string, string> = {
      pdf: 'bg-red-100 text-red-800',
      docx: 'bg-blue-100 text-blue-800',
      doc: 'bg-blue-100 text-blue-800',
    };
    return badgeColors[extension] || 'bg-gray-100 text-gray-800';
  };

  const open = () => setIsOpen(true);
  const close = () => {
    setIsOpen(false);
    setIsFullscreen(false);
    if (onClose) onClose();
  };
  const toggleFullscreen = () => setIsFullscreen((prev) => !prev);

  return (
    <>
      {/* Trigger (only shown when not externally controlled) */}
      {!onClose && (
        <button
          onClick={open}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
        >
          <DocumentIcon className="w-4 h-4" />
          Preview
        </button>
      )}

      {/* Modal Overlay */}
      {(isOpen || onClose) && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={close} />
          <div
            className={`relative z-10 flex flex-col bg-white shadow-2xl transition-all duration-300 ${
              isFullscreen
                ? 'fixed inset-0 rounded-none'
                : 'fixed inset-4 md:inset-8 lg:inset-12 rounded-2xl'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <DocumentIcon className="w-5 h-5 text-gray-400 flex-shrink-0" />
                <span className="text-sm font-medium text-gray-900 truncate">{filename}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-medium uppercase flex-shrink-0 ${getFileTypeBadge()}`}
                >
                  {extension}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <a
                  href={documentUrl}
                  download={filename}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                >
                  <ArrowDownTrayIcon className="w-4 h-4" />
                  Download
                </a>
                <button
                  onClick={toggleFullscreen}
                  className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition"
                  title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                >
                  {isFullscreen ? (
                    <ArrowsPointingInIcon className="w-5 h-5" />
                  ) : (
                    <ArrowsPointingOutIcon className="w-5 h-5" />
                  )}
                </button>
                <button
                  onClick={close}
                  className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-hidden bg-gray-100">
              {isPdf ? (
                <iframe
                  src={documentUrl}
                  className="w-full h-full border-0"
                  title={`Preview of ${filename}`}
                />
              ) : isDocx ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-8">
                  <DocumentIcon className="w-16 h-16 text-gray-300 mb-4" />
                  <p className="text-lg font-medium text-gray-700 mb-2">
                    Preview not available for .{extension} files
                  </p>
                  <p className="text-sm text-gray-500 mb-6">
                    Download the file to view it in your preferred application.
                  </p>
                  <a
                    href={documentUrl}
                    download={filename}
                    className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 transition text-sm font-medium"
                  >
                    <ArrowDownTrayIcon className="w-5 h-5" />
                    Download {filename}
                  </a>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center px-8">
                  <DocumentIcon className="w-16 h-16 text-gray-300 mb-4" />
                  <p className="text-lg font-medium text-gray-700 mb-2">
                    Preview not available for this file type
                  </p>
                  <p className="text-sm text-gray-500 mb-6">
                    Download the file to view it.
                  </p>
                  <a
                    href={documentUrl}
                    download={filename}
                    className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 transition text-sm font-medium"
                  >
                    <ArrowDownTrayIcon className="w-5 h-5" />
                    Download {filename}
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
