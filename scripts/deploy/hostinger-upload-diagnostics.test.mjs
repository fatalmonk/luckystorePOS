import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createTusRequestOptions,
  formatUploadResponseFailure,
  isTransientUploadFailure,
} from './hostinger-upload-diagnostics.mjs';

test('uses IPv4 for both Hostinger TUS request methods', () => {
  const postOptions = createTusRequestOptions({
    method: 'POST',
    authKey: 'auth-key',
    restAuth: 'rest-auth',
    fileSize: 123,
  });
  const patchOptions = createTusRequestOptions({
    method: 'PATCH',
    authKey: 'auth-key',
    restAuth: 'rest-auth',
    fileSize: 123,
  });

  assert.equal(postOptions.method, 'POST');
  assert.equal(postOptions.family, 4);
  assert.equal(patchOptions.method, 'PATCH');
  assert.equal(patchOptions.family, 4);
});

test('retries transient Hostinger upload network failures', () => {
  assert.equal(isTransientUploadFailure({ code: 'ETIMEDOUT' }), true);
  assert.equal(isTransientUploadFailure({ code: 'ECONNRESET' }), true);
  assert.equal(isTransientUploadFailure({ code: 'EAI_AGAIN' }), true);
  assert.equal(isTransientUploadFailure({ code: 'CERT_HAS_EXPIRED' }), false);
});

test('preserves retry handling for transient Hostinger HTTP responses', () => {
  assert.equal(isTransientUploadFailure({ statusCode: 503 }), true);
  assert.equal(isTransientUploadFailure({ statusCode: 400 }), false);
});

test('formats Hostinger upload status and response body without exposing upload credentials', () => {
  const message = formatUploadResponseFailure({
    phase: 'TUS PATCH',
    statusCode: 413,
    statusMessage: 'Payload Too Large',
    headers: { 'x-request-id': 'request-123' },
    body: 'upload rejected; auth=secret-auth; rest=secret-rest; url=https://files.test/signed-path',
    secrets: ['secret-auth', 'secret-rest', 'https://files.test/signed-path'],
  });

  assert.match(message, /TUS PATCH failed: HTTP 413 Payload Too Large/);
  assert.match(message, /request-id: request-123/);
  assert.match(message, /upload rejected/);
  assert.doesNotMatch(message, /secret-auth|secret-rest|signed-path/);
});

test('bounds an oversized Hostinger response body in logs', () => {
  const message = formatUploadResponseFailure({
    phase: 'TUS creation',
    statusCode: 500,
    body: 'x'.repeat(10_000),
  });

  assert.ok(message.length < 5_000);
  assert.match(message, /response body truncated/);
});
