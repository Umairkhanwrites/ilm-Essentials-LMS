import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function resolveOrCreateCollection(
  libraryId: string,
  apiKey: string,
  courseTitle: string
): Promise<string | null> {
  const cleanName = String(courseTitle || '').trim().slice(0, 100);
  if (!cleanName) return null;

  try {
    const listRes = await fetch(
      `https://video.bunnycdn.com/library/${libraryId}/collections?page=1&itemsPerPage=50&search=${encodeURIComponent(cleanName)}`,
      {
        headers: { AccessKey: apiKey, Accept: 'application/json' },
      }
    );
    if (listRes.ok) {
      const listJson = await listRes.json();
      const items = Array.isArray(listJson?.items) ? listJson.items : [];
      const exact = items.find(
        (c: { name?: string; guid?: string }) =>
          String(c?.name || '').trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (exact?.guid) return exact.guid;
    }

    const createRes = await fetch(
      `https://video.bunnycdn.com/library/${libraryId}/collections`,
      {
        method: 'POST',
        headers: {
          AccessKey: apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ name: cleanName }),
      }
    );
    if (createRes.ok) {
      const created = await createRes.json();
      return created?.guid || null;
    }
  } catch (err) {
    console.warn('Collection lookup/create skipped:', err);
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const libraryId = (Deno.env.get('BUNNY_STREAM_LIBRARY_ID') || '').trim();
    const apiKey = (Deno.env.get('BUNNY_STREAM_API_KEY') || '').trim();

    if (!libraryId || !apiKey) {
      return jsonResponse(
        {
          success: false,
          error: 'Bunny Stream credentials are not configured on the server.',
        },
        500
      );
    }

    // 1. Verify caller is an authenticated Admin or Faculty instructor
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return jsonResponse({ success: false, error: 'Missing authorization token.' }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: userData, error: userErr } = await adminClient.auth.getUser(token);
    if (userErr || !userData?.user) {
      return jsonResponse({ success: false, error: 'Invalid or expired session.' }, 401);
    }

    const uid = userData.user.id;
    const [stdRes, instRes] = await Promise.all([
      adminClient.from('students').select('role, deleted_at').eq('id', uid).maybeSingle(),
      adminClient.from('instructors').select('id, deleted_at').eq('auth_user_id', uid).maybeSingle(),
    ]);

    const metaRole = String(
      userData.user.app_metadata?.role || userData.user.user_metadata?.role || ''
    ).toLowerCase();
    const dbRole = String(stdRes.data?.role || '').toLowerCase();
    const isAllowed =
      dbRole === 'admin' ||
      metaRole === 'admin' ||
      dbRole === 'instructor' ||
      metaRole === 'instructor' ||
      Boolean(instRes.data?.id && !instRes.data?.deleted_at);

    if (!isAllowed) {
      return jsonResponse(
        { success: false, error: 'Only Administrators and Faculty can upload videos.' },
        403
      );
    }

    const body = await req.json().catch(() => ({}));
    const action = body?.action || 'create_video';

    if (action === 'get_status') {
      const videoId = String(body?.videoId || '').trim();
      if (!videoId) {
        return jsonResponse({ success: false, error: 'videoId is required.' }, 400);
      }
      const stRes = await fetch(
        `https://video.bunnycdn.com/library/${libraryId}/videos/${encodeURIComponent(videoId)}`,
        { headers: { AccessKey: apiKey, Accept: 'application/json' } }
      );
      if (!stRes.ok) {
        return jsonResponse({ success: false, error: `Bunny status check failed (${stRes.status}).` }, 502);
      }
      const stJson = await stRes.json();
      return jsonResponse({
        success: true,
        status: stJson.status,
        encodeProgress: stJson.encodeProgress ?? 0,
        lengthSeconds: stJson.length ?? 0,
      });
    }

    // Default action: create_video + generate single-video SHA-256 TUS upload signature
    const rawTitle = String(body?.title || 'Untitled Lecture').trim().slice(0, 180) || 'Untitled Lecture';
    const courseTitle = String(body?.courseTitle || '').trim();
    const collectionId = courseTitle
      ? await resolveOrCreateCollection(libraryId, apiKey, courseTitle)
      : null;

    const createPayload: Record<string, string> = { title: rawTitle };
    if (collectionId) createPayload.collectionId = collectionId;

    const createRes = await fetch(
      `https://video.bunnycdn.com/library/${libraryId}/videos`,
      {
        method: 'POST',
        headers: {
          AccessKey: apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(createPayload),
      }
    );

    if (!createRes.ok) {
      const errText = await createRes.text().catch(() => '');
      return jsonResponse(
        {
          success: false,
          error: `Bunny.net video creation failed (${createRes.status}): ${errText.slice(0, 200)}`,
        },
        502
      );
    }

    const createdVideo = await createRes.json();
    const videoId = createdVideo?.guid;
    if (!videoId) {
      return jsonResponse({ success: false, error: 'Bunny.net did not return a video GUID.' }, 502);
    }

    // Bunny TUS upload signature: SHA256(library_id + api_key + expiration_time + video_id)
    const expirationTime = Math.floor(Date.now() / 1000) + 3600; // 1 hour window for large uploads
    const signature = await sha256Hex(`${libraryId}${apiKey}${expirationTime}${videoId}`);

    return jsonResponse({
      success: true,
      libraryId,
      videoId,
      collectionId,
      expirationTime,
      signature,
      embedUrl: `https://iframe.mediadelivery.net/embed/${libraryId}/${videoId}`,
    });
  } catch (err) {
    console.error('bunny-stream-upload error:', err);
    return jsonResponse(
      { success: false, error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500
    );
  }
});
