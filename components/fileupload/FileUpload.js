'use client';

import { memo, useCallback, useEffect } from 'react';
import { useHistoryWorker } from '@/hooks/useHistoryWorker';
import { isSqliteHeader } from '@/lib/sqlite';
import { useDropzone } from 'react-dropzone';
import { FaUpload } from 'react-icons/fa';
import { toast } from 'sonner';
import HomeNavBar from './HomeNavBar';

const FileUpload = memo(function FileUpload({
  onHistoryLoaded,
  setIsProcessing,
  setProgress,
}) {
  const { parseHistory, progress, error, isProcessing } = useHistoryWorker();

  // Propagate processing state to parent
  useEffect(() => {
    setIsProcessing?.(isProcessing);
  }, [isProcessing, setIsProcessing]);

  // Propagate progress to parent
  useEffect(() => {
    setProgress?.(progress);
  }, [progress, setProgress]);

  // Handle completion
  useEffect(() => {
    if (progress?.stage === 'complete') {
      onHistoryLoaded?.();
    }
  }, [progress, onHistoryLoaded]);

  // Handle errors
  useEffect(() => {
    if (error) {
      toast.error('Error', {
        description: error.message || 'Error processing file',
      });
    }
  }, [error]);

  const onDrop = useCallback(
    async (acceptedFiles) => {
      if (acceptedFiles.length === 0) {
        toast.error('Error', {
          description: 'No file selected',
        });
        return;
      }

      const file = acceptedFiles[0];
      const header = new Uint8Array(await file.slice(0, 15).arrayBuffer());
      if (!isSqliteHeader(header)) {
        toast.error('Not a history database', {
          description:
            'Drop the History file, History.db, or places.sqlite from the browser profile.',
        });
        return;
      }

      await parseHistory(file);
    },
    [parseHistory],
  );

  const { getRootProps, getInputProps } = useDropzone({
    onDrop,
    multiple: false,
  });

  return (
    <div className="flex flex-col items-center gap-5">
      <div
        {...getRootProps({ 'aria-label': 'Upload browser history file' })}
        className="w-[300px] sm:w-[420px] md:w-[520px] min-h-[220px] sm:min-h-[260px] border-2 border-dashed rounded-lg cursor-pointer hover:border-blue-500 hover:bg-gray-900 transition-all duration-200 flex items-center justify-center px-6"
      >
        <input
          {...getInputProps({ 'aria-label': 'Upload browser history file' })}
        />
        <div className="flex flex-col items-center gap-3 text-center">
          <FaUpload size={32} aria-hidden="true" />
          <p className="text-sm text-gray-200">Drop a browser history database</p>
          <p className="text-xs text-gray-500 leading-relaxed">
            Chrome, Edge, Brave, or Opera: the file named History. Firefox:
            places.sqlite. Safari: History.db.
          </p>
          <p className="text-xs text-gray-500">
            Parsed in this browser. The file is not uploaded.
          </p>
        </div>
      </div>
      <HomeNavBar />
    </div>
  );
});

export default FileUpload;
