import { createClient } from 'npm:@supabase/supabase-js@2';

const MAX_BODY_BYTES = 2048;
const PHONE_REGEX = /^[6-9][0-9]{9}$/;
const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;
const GENERIC_INVALID_CREDENTIALS = 'Invalid credentials.';

interface AdminProfileRow {
  id: string;
  auth_user_id: string;
  username: string;
  phone: string;
  full_name: string;
  agency_name: string;
  role_label: string;
}

function getAllowedOrigins(): string[] {
  const raw = Deno.env.get('ALLOWED_ORIGINS') ?? '';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

function buildCorsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type',
  };

  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin';
  }

  return headers;
}

function jsonResponse(
  status: number,
  body: Record<string, unknown>,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function constantTimeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);

  if (aBytes.length !== bBytes.length) {
    return false;
  }

  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

type BodyReadResult =
  | { ok: true; text: string }
  | { ok: false; status: 400 | 413; error: string };

async function readRequestBodyWithLimit(
  req: Request,
  maxBytes: number,
): Promise<BodyReadResult> {
  if (!req.body) {
    return { ok: false, status: 400, error: 'Invalid login request.' };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (!value || value.byteLength === 0) {
        continue;
      }

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413, error: 'Payload too large.' };
      }

      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: 'Invalid login request.' };
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Ignore if stream was already closed or cancelled.
    }
  }

  if (totalBytes === 0) {
    return { ok: false, status: 400, error: 'Invalid login request.' };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(combined);
    return { ok: true, text };
  } catch {
    return { ok: false, status: 400, error: 'Invalid login request.' };
  }
}

Deno.serve(async (req: Request): Promise<Response> => {
  const origin = req.headers.get('Origin');
  const allowedOrigins = getAllowedOrigins();

  if (origin && !allowedOrigins.includes(origin)) {
    return new Response(JSON.stringify({ error: 'Origin not allowed.' }), {
      status: 403,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  }

  const corsHeaders = buildCorsHeaders(origin);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.' }, corsHeaders);
  }

  const contentLengthHeader = req.headers.get('Content-Length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      return jsonResponse(413, { error: 'Payload too large.' }, corsHeaders);
    }
  }

  const bodyResult = await readRequestBodyWithLimit(req, MAX_BODY_BYTES);
  if (!bodyResult.ok) {
    return jsonResponse(
      bodyResult.status,
      { error: bodyResult.error },
      corsHeaders,
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(bodyResult.text);
  } catch {
    return jsonResponse(400, { error: 'Invalid login request.' }, corsHeaders);
  }

  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return jsonResponse(400, { error: 'Invalid login request.' }, corsHeaders);
  }

  const { phone: rawPhone, username: rawUsername, password } = payload as Record<
    string,
    unknown
  >;

  if (
    typeof rawPhone !== 'string' ||
    typeof rawUsername !== 'string' ||
    typeof password !== 'string'
  ) {
    return jsonResponse(400, { error: 'Invalid login request.' }, corsHeaders);
  }

  const phone = rawPhone.trim();
  const username = rawUsername.trim().toLowerCase();

  if (
    !PHONE_REGEX.test(phone) ||
    !USERNAME_REGEX.test(username) ||
    password.length < 1 ||
    password.length > 128
  ) {
    return jsonResponse(400, { error: 'Invalid login request.' }, corsHeaders);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
    console.error('[admin-login] missing_server_configuration');
    return jsonResponse(
      500,
      { error: 'Authentication service unavailable.' },
      corsHeaders,
    );
  }

  const clientOptions = {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  };

  try {
    const supabaseAdmin = createClient(
      supabaseUrl,
      supabaseServiceRoleKey,
      clientOptions,
    );
    const supabaseAuth = createClient(
      supabaseUrl,
      supabaseAnonKey,
      clientOptions,
    );

    const { data: profiles, error: profileError } = await supabaseAdmin
      .from('admin_profiles')
      .select('id, auth_user_id, username, phone, full_name, agency_name, role_label')
      .limit(2);

    if (profileError || !profiles || profiles.length !== 1) {
      console.info('[admin-login] auth_failed reason=profile_unavailable');
      return jsonResponse(
        401,
        { error: GENERIC_INVALID_CREDENTIALS },
        corsHeaders,
      );
    }

    const profile = profiles[0] as AdminProfileRow;
    const phoneMatches = constantTimeEqual(profile.phone, phone);
    const usernameMatches = constantTimeEqual(profile.username, username);

    if (!phoneMatches || !usernameMatches) {
      console.info('[admin-login] auth_failed reason=credential_mismatch');
      return jsonResponse(
        401,
        { error: GENERIC_INVALID_CREDENTIALS },
        corsHeaders,
      );
    }

    const { data: userLookup, error: userLookupError } =
      await supabaseAdmin.auth.admin.getUserById(profile.auth_user_id);

    const internalEmail = userLookup?.user?.email;
    if (userLookupError || !internalEmail) {
      console.info('[admin-login] auth_failed reason=auth_identity_missing');
      return jsonResponse(
        401,
        { error: GENERIC_INVALID_CREDENTIALS },
        corsHeaders,
      );
    }

    const { data: signInData, error: signInError } =
      await supabaseAuth.auth.signInWithPassword({
        email: internalEmail,
        password,
      });

    if (signInError || !signInData.session) {
      console.info('[admin-login] auth_failed reason=password_rejected');
      return jsonResponse(
        401,
        { error: GENERIC_INVALID_CREDENTIALS },
        corsHeaders,
      );
    }

    console.info('[admin-login] auth_succeeded status=200');

    return jsonResponse(
      200,
      {
        access_token: signInData.session.access_token,
        refresh_token: signInData.session.refresh_token,
        expires_in: signInData.session.expires_in,
        token_type: signInData.session.token_type,
        admin: {
          id: profile.id,
          username: profile.username,
          fullName: profile.full_name,
          agencyName: profile.agency_name,
          roleLabel: profile.role_label,
        },
      },
      corsHeaders,
    );
  } catch {
    console.error('[admin-login] unexpected_auth_error');
    return jsonResponse(
      500,
      { error: 'Authentication service unavailable.' },
      corsHeaders,
    );
  }
});
