/**
 * Direct Browser -> Bunny.net Stream Resumable Video Uploader (TUS Protocol)
 *
 * 1. Calls our Supabase Edge Function (`bunny-stream-upload`) with the admin/faculty JWT.
 *    The Edge Function creates the video placeholder in Bunny Stream (grouped into a
 *    course-named Collection) and returns a 1-hour single-video SHA-256 TUS signature.
 *    The real Bunny Stream Library API Key NEVER leaves the server.
 * 2. Streams the video file directly from the browser to https://video.bunnycdn.com/tusupload
 *    in resumable 5 MB chunks (zero load on Contabo VPS disk or bandwidth).
 */
import * as tus from 'tus-js-client';
import { supabase, isSupabaseConfigured } from './supabase';

/**
 * Reads video duration in minutes directly from a local File object (instant, offline)
 */
export function detectLocalVideoDurationMinutes(file) {
  return new Promise((resolve) => {
    if (!file || typeof URL === 'undefined') {
      resolve(0);
      return;
    }
    const objUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    const cleanup = () => {
      try {
        video.src = '';
        URL.revokeObjectURL(objUrl);
      } catch (_) {}
    };
    const timer = setTimeout(() => {
      cleanup();
      resolve(0);
    }, 5000);
    video.onloadedmetadata = () => {
      clearTimeout(timer);
      const mins = Number.isFinite(video.duration) && video.duration > 0
        ? Math.max(1, Math.round(video.duration / 60))
        : 0;
      cleanup();
      resolve(mins);
    };
    video.onerror = () => {
      clearTimeout(timer);
      cleanup();
      resolve(0);
    };
    video.src = objUrl;
  });
}

/**
 * Upload a local video file directly to Bunny.net Stream via TUS resumable upload.
 *
 * @param {object} params
 * @param {File} params.file - Local video file (.mp4, .mov, .mkv, .webm)
 * @param {string} params.title - Video / lesson title
 * @param {string} [params.courseTitle] - Course title (auto-organizes into Bunny Collection)
 * @param {function} [params.onProgress] - Callback ({ percent, bytesUploaded, bytesTotal })
 * @param {function} [params.onUploadInstance] - Receives the tus.Upload instance so UI can cancel/abort
 */
export async function uploadVideoToBunnyStream({
  file,
  title,
  courseTitle = '',
  onProgress,
  onUploadInstance,
}) {
  if (!isSupabaseConfigured) {
    return { success: false, error: 'Supabase is not configured.' };
  }
  if (!file) {
    return { success: false, error: 'Please select a video file to upload.' };
  }

  const cleanTitle =
    String(title || '').trim() ||
    file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() ||
    'Untitled Lecture';

  // Detect duration immediately from the local video file
  const durationMinutes = await detectLocalVideoDurationMinutes(file);

  // Step 1: Request single-video TUS upload signature from our Supabase Edge Function
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;
  if (!accessToken) {
    return { success: false, error: 'Please sign in again before uploading videos.' };
  }

  const { data: initData, error: initErr } = await supabase.functions.invoke(
    'bunny-stream-upload',
    {
      body: {
        action: 'create_video',
        title: cleanTitle,
        courseTitle: String(courseTitle || '').trim(),
      },
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (initErr || !initData?.success) {
    const errMsg = initData?.error || initErr?.message || 'Failed to initialize Bunny.net video upload.';
    return { success: false, error: errMsg };
  }

  const { libraryId, videoId, expirationTime, signature, embedUrl } = initData;

  // Step 2: Stream file directly from browser -> Bunny.net TUS endpoint
  return new Promise((resolve) => {
    const upload = new tus.Upload(file, {
      endpoint: 'https://video.bunnycdn.com/tusupload',
      retryDelays: [0, 1500, 3000, 5000, 10000],
      chunkSize: 5 * 1024 * 1024, // 5 MB resumable chunks
      headers: {
        AuthorizationSignature: signature,
        AuthorizationExpire: String(expirationTime),
        VideoId: videoId,
        LibraryId: String(libraryId),
      },
      metadata: {
        filetype: file.type || 'video/mp4',
        title: cleanTitle,
      },
      onError(error) {
        console.error('Bunny TUS upload error:', error);
        resolve({
          success: false,
          error: error?.message || 'Video upload to Bunny.net failed. You can retry safely.',
        });
      },
      onProgress(bytesUploaded, bytesTotal) {
        const percent = bytesTotal > 0 ? Math.min(100, Math.round((bytesUploaded / bytesTotal) * 100)) : 0;
        onProgress?.({ percent, bytesUploaded, bytesTotal });
      },
      onSuccess() {
        onProgress?.({ percent: 100, bytesUploaded: file.size, bytesTotal: file.size });
        resolve({
          success: true,
          embedUrl,
          videoId,
          libraryId,
          durationMinutes,
        });
      },
    });

    onUploadInstance?.(upload);
    upload.start();
  });
}
