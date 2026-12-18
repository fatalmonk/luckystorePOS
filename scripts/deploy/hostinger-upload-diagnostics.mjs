const MAX_LOGGED_RESPONSE_CHARS = 4_000;
// GitHub-hosted runners can have an unreachable IPv6 route while Hostinger's
// file host advertises both A and AAAA records. Keep TUS uploads on IPv4.
export const TUS_UPLOAD_IP_FAMILY = 4;
const TRANSIENT_HTTP_STATUSES = new Set([403, 408, 409, 429, 500, 502, 503, 504]);
const TRANSIENT_NETWORK_CODES = new Set([
  'ECONNRESET',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EAI_AGAIN',
]);

export function createTusRequestOptions({ method, authKey, restAuth, fileSize }) {
  const headers = {
    'User-Agent': 'LuckyStore-Deploy/1.0',
    'X-Auth': authKey,
    'X-Auth-Rest': restAuth,
    'Tus-Resumable': '1.0.0',
  };

  if (method === 'POST') {
    Object.assign(headers, {
      'Upload-Length': String(fileSize),
      'Upload-Offset': '0',
    });
  } else if (method === 'PATCH') {
    Object.assign(headers, {
      'Content-Type': 'application/offset+octet-stream',
      'Upload-Offset': '0',
      'Content-Length': String(fileSize),
    });
  } else {
    throw new Error(`Unsupported TUS request method: ${method}`);
  }

  return {
    method,
    family: TUS_UPLOAD_IP_FAMILY,
    headers,
  };
}

export function isTransientUploadFailure(error) {
  return TRANSIENT_HTTP_STATUSES.has(error?.statusCode)
    || TRANSIENT_NETWORK_CODES.has(error?.code);
}

export function formatUploadResponseFailure({
  phase,
  statusCode,
  statusMessage,
  headers = {},
  body = '',
  secrets = [],
}) {
  let safeBody = String(body || '<empty response body>');
  for (const secret of secrets) {
    if (typeof secret === 'string' && secret.length > 0) {
      safeBody = safeBody.replaceAll(secret, '[REDACTED]');
    }
  }

  const truncated = safeBody.length > MAX_LOGGED_RESPONSE_CHARS;
  if (truncated) safeBody = `${safeBody.slice(0, MAX_LOGGED_RESPONSE_CHARS)}… [response body truncated]`;

  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]),
  );
  const requestId = normalizedHeaders['x-request-id']
    || normalizedHeaders['request-id']
    || normalizedHeaders['trace-id'];
  const status = [statusCode, statusMessage].filter(Boolean).join(' ') || 'unknown status';

  return [
    `Hostinger ${phase} failed: HTTP ${status}`,
    requestId ? `request-id: ${requestId}` : null,
    `response body: ${safeBody}`,
  ].filter(Boolean).join('\n');
}
