export type ParsedRecoveryLink =
  | { kind: 'ignore' }
  | { kind: 'code'; code: string }
  | { kind: 'error'; message: string };

const EXPIRED_LINK_MESSAGE =
  'This password reset link has expired. Please request a new reset link.';
const INVALID_LINK_MESSAGE =
  'This password reset link is invalid or has already been used. Please request a new reset link.';
const UNSUPPORTED_LINK_MESSAGE =
  'This password reset link format is no longer supported. Please request a new reset link.';

function collectParams(rawSection: string, target: Map<string, string>): void {
  const cleaned = rawSection.replace(/^[?#]/, '').trim();
  if (!cleaned) {
    return;
  }

  const searchParams = new URLSearchParams(cleaned);
  searchParams.forEach((value, key) => {
    if (!target.has(key) && value.length > 0) {
      target.set(key, value);
    }
  });
}

function isResetPasswordRoute(url: URL): boolean {
  const normalizedHost = url.hostname.toLowerCase();
  const normalizedPath = url.pathname.replace(/\/+$/, '').toLowerCase();
  return (
    normalizedHost === 'reset-password' ||
    normalizedPath === '/reset-password' ||
    normalizedPath.endsWith('/--/reset-password') ||
    normalizedPath.endsWith('/reset-password')
  );
}

function mapUrlErrorToMessage(
  errorCode: string,
  errorName: string,
  errorDescription: string,
): string {
  const combined = `${errorCode} ${errorName} ${errorDescription}`.toLowerCase();

  if (combined.includes('expired') || combined.includes('otp_expired')) {
    return EXPIRED_LINK_MESSAGE;
  }
  if (
    combined.includes('invalid') ||
    combined.includes('access_denied') ||
    combined.includes('not found') ||
    combined.includes('used')
  ) {
    return INVALID_LINK_MESSAGE;
  }
  return INVALID_LINK_MESSAGE;
}

export function parseRecoveryLink(
  rawUrl: string | null | undefined,
): ParsedRecoveryLink {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { kind: 'ignore' };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return { kind: 'ignore' };
  }

  const isResetRoute = isResetPasswordRoute(parsedUrl);
  const params = new Map<string, string>();
  collectParams(parsedUrl.search, params);
  collectParams(parsedUrl.hash, params);

  const errorCode = params.get('error_code') ?? '';
  const errorName = params.get('error') ?? '';
  const errorDescription = params.get('error_description') ?? '';
  const code = params.get('code')?.trim() ?? '';
  const hasImplicitToken =
    params.has('access_token') || params.has('refresh_token');
  const linkType = params.get('type')?.toLowerCase() ?? '';

  if (!isResetRoute && !code && linkType !== 'recovery') {
    return { kind: 'ignore' };
  }

  if (errorCode || errorName || errorDescription) {
    return {
      kind: 'error',
      message: mapUrlErrorToMessage(errorCode, errorName, errorDescription),
    };
  }

  if (code.length > 0) {
    return { kind: 'code', code };
  }

  if (hasImplicitToken) {
    return { kind: 'error', message: UNSUPPORTED_LINK_MESSAGE };
  }

  if (isResetRoute) {
    return { kind: 'error', message: INVALID_LINK_MESSAGE };
  }

  return { kind: 'ignore' };
}
