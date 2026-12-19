import { useRef, useState, type DragEvent } from 'react';
import { FileImage, FileText, Loader2, Upload, X } from 'lucide-react';
import type { IntakeResponse, IntakeSourceType, ThreadMessage } from '../shared/types.ts';
import { parseThreadMessages } from '../shared/threadParser.ts';

interface MultiSourceIntakeProps {
  onLoaded: (payload: {
    text: string;
    sourceType: IntakeSourceType;
    fileName: string;
    threadMessages: ThreadMessage[];
    note: string;
  }) => void;
  disabled?: boolean;
}

const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPTED_TYPES = '.txt,.md,.pdf,.png,.jpg,.jpeg,.webp';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export function MultiSourceIntake({ onLoaded, disabled }: MultiSourceIntakeProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastImport, setLastImport] = useState<{ fileName: string; note: string } | null>(null);

  async function processFile(file: File) {
    setError(null);

    if (file.size === 0) {
      setError('This file is empty.');
      return;
    }

    if (file.size > MAX_BYTES) {
      setError('Please upload a file smaller than 4 MB.');
      return;
    }

    const lower = file.name.toLowerCase();
    const isText =
      lower.endsWith('.txt') ||
      lower.endsWith('.md') ||
      file.type === 'text/plain' ||
      file.type === 'text/markdown';

    if (isText) {
      try {
        const raw = (await file.text()).slice(0, 12000).trim();
        if (raw.length < 5) {
          setError('The text file must contain at least 5 characters.');
          return;
        }
        const parsedThread = parseThreadMessages(raw);
        const note =
          parsedThread.length >= 2
            ? `Loaded ${parsedThread.length} chat messages locally from ${file.name}.`
            : `Loaded text locally from ${file.name}.`;
        setLastImport({ fileName: file.name, note });
        onLoaded({
          text: raw,
          sourceType: parsedThread.length >= 2 ? 'thread' : 'txt',
          fileName: file.name,
          threadMessages: parsedThread,
          note,
        });
      } catch {
        setError('Could not read the text file.');
      }
      return;
    }

    let mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'application/pdf' | null = null;
    if (file.type === 'image/png' || lower.endsWith('.png')) mimeType = 'image/png';
    else if (file.type === 'image/jpeg' || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) mimeType = 'image/jpeg';
    else if (file.type === 'image/webp' || lower.endsWith('.webp')) mimeType = 'image/webp';
    else if (file.type === 'application/pdf' || lower.endsWith('.pdf')) mimeType = 'application/pdf';

    if (!mimeType) {
      setError('Supported files: PNG, JPEG, WEBP screenshots, PDF, TXT, or MD.');
      return;
    }

    setIsUploading(true);
    try {
      const base64Data = await fileToBase64(file);
      const res = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType,
          base64Data,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not extract text from this file.');
        return;
      }

      const intake = data as IntakeResponse;
      const note =
        intake.notes ||
        `Extracted text from ${intake.fileName}. Review before analyzing.`;
      setLastImport({ fileName: intake.fileName, note });
      onLoaded({
        text: intake.extractedText,
        sourceType: intake.sourceType,
        fileName: intake.fileName,
        threadMessages: intake.threadMessages,
        note,
      });
    } catch {
      setError('Could not reach the server to read this file. Please try again.');
    } finally {
      setIsUploading(false);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (disabled || isUploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void processFile(file);
          }
          e.target.value = '';
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !isUploading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 text-[12px] transition-colors ${
          dragging
            ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A]'
            : 'border-slate-300 bg-[#F8FAFC] text-slate-600'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {isUploading ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#1D4ED8]" />
          ) : (
            <FileImage className="h-3.5 w-3.5 shrink-0 text-slate-500" />
          )}
          <span className="truncate">
            {isUploading
              ? 'Reading screenshot or PDF...'
              : 'Import screenshot, PDF, or TXT / MD (max 4 MB)'}
          </span>
        </div>

        <button
          type="button"
          disabled={disabled || isUploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[12px] font-medium text-[#0B1730] hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
        >
          <Upload className="h-3 w-3" />
          Upload file
        </button>
      </div>

      {lastImport && !error && (
        <div className="flex items-center justify-between gap-2 text-[12px] text-[#047857]">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{lastImport.note}</span>
          </span>
          <button
            type="button"
            onClick={() => setLastImport(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
            aria-label="Dismiss import note"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start justify-between gap-2 rounded-md border border-[#DC2626]/30 bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#991B1B]">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-[#991B1B]/70 hover:text-[#991B1B] cursor-pointer shrink-0"
            aria-label="Dismiss upload error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
