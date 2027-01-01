import React, { useState, useRef } from 'react';
import { UploadCloud, CheckCircle2, AlertCircle, X, Loader2, Film } from 'lucide-react';
import { uploadVideoToBunnyStream } from '../../services/bunnyUpload';

function formatMb(bytes) {
  if (!bytes) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function BunnyVideoUploader({
  lessonTitle = '',
  courseTitle = '',
  onUploaded,
  compact = false,
}) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, bytesUploaded: 0, bytesTotal: 0 });
  const [selectedFileName, setSelectedFileName] = useState('');
  const [uploadedInfo, setUploadedInfo] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const uploadRef = useRef(null);
  const inputRef = useRef(null);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploadedInfo(null);
    setSelectedFileName(file.name);
    setProgress({ percent: 0, bytesUploaded: 0, bytesTotal: file.size });
    setUploading(true);

    const res = await uploadVideoToBunnyStream({
      file,
      title: lessonTitle || file.name.replace(/\.[^/.]+$/, ''),
      courseTitle,
      onProgress: (p) => setProgress(p),
      onUploadInstance: (inst) => {
        uploadRef.current = inst;
      },
    });

    setUploading(false);
    uploadRef.current = null;
    if (inputRef.current) inputRef.current.value = '';

    if (!res.success) {
      setErrorMsg(res.error || 'Video upload failed.');
      return;
    }

    setUploadedInfo({
      fileName: file.name,
      libraryId: res.libraryId,
      videoId: res.videoId,
      durationMinutes: res.durationMinutes,
    });

    onUploaded?.({
      embedUrl: res.embedUrl,
      videoId: res.videoId,
      libraryId: res.libraryId,
      durationMinutes: res.durationMinutes,
      fileName: file.name,
    });
  };

  const handleCancel = () => {
    try {
      uploadRef.current?.abort();
    } catch (_) {}
    uploadRef.current = null;
    setUploading(false);
    setProgress({ percent: 0, bytesUploaded: 0, bytesTotal: 0 });
    setErrorMsg('Upload cancelled.');
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="space-y-2">
      {!uploading ? (
        <label
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border-2 border-dashed border-emerald-300/80 bg-emerald-50/40 hover:bg-emerald-50/80 transition-colors cursor-pointer ${
            compact ? 'p-3' : 'p-4'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center justify-center shrink-0">
              <UploadCloud size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-emerald-950">
                Upload Video Directly to Bunny.net Stream
              </div>
              <div className="text-[11px] text-emerald-800/80">
                Resumable direct upload (.mp4, .mov, .mkv, .webm) — auto-fills embed URL &amp; duration
              </div>
            </div>
          </div>
          <span className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B3324] hover:bg-[#072318] text-white text-xs font-bold shrink-0">
            <Film size={13} />
            <span>Choose Video</span>
          </span>
          <input
            ref={inputRef}
            type="file"
            accept="video/*,.mp4,.mov,.mkv,.webm,.m4v"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      ) : (
        <div className="p-3.5 rounded-xl bg-primary-50 border border-primary-200 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 font-bold text-primary-950 min-w-0">
              <Loader2 size={14} className="animate-spin text-primary-700 shrink-0" />
              <span className="truncate">Uploading &ldquo;{selectedFileName}&rdquo; to Bunny.net...</span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-bold text-primary-900">{progress.percent}%</span>
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-red-200 text-red-700 hover:bg-red-50 text-[11px] font-bold cursor-pointer"
              >
                <X size={11} />
                Cancel
              </button>
            </div>
          </div>
          <div className="w-full h-2 bg-primary-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary-700 transition-all duration-200"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
          <div className="text-[11px] text-primary-800/80 flex items-center justify-between">
            <span>
              {formatMb(progress.bytesUploaded)} / {formatMb(progress.bytesTotal)} (resumable direct upload)
            </span>
            <span>Keep this tab open</span>
          </div>
        </div>
      )}

      {uploadedInfo && !uploading && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
          <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
          <span>
            <strong>Uploaded to Bunny.net</strong> (Library {uploadedInfo.libraryId}) — embed URL filled automatically
            {uploadedInfo.durationMinutes > 0 ? ` · ${uploadedInfo.durationMinutes} min` : ''}. Bunny is encoding in the background.
          </span>
        </div>
      )}

      {errorMsg && !uploading && (
        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
          <AlertCircle size={14} className="text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
