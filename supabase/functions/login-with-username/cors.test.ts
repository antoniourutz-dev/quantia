import { buildCorsHeaders, corsPreflightResponse } from '../_shared/cors.ts';
import { LOGIN_REQUIRED_ORIGINS } from './origins.ts';

Deno.test('KG03: all verified production aliases receive matching CORS headers', () => {
  for (const origin of LOGIN_REQUIRED_ORIGINS) {
    const req = new Request('https://example.invalid/login', { method: 'OPTIONS', headers: { origin } });
    const response = corsPreflightResponse(req, LOGIN_REQUIRED_ORIGINS);
    if (response?.status !== 200 || response.headers.get('access-control-allow-origin') !== origin) throw new Error('Preflight failed: ' + origin);
    const post = new Request(req.url, { method: 'POST', headers: { origin } });
    const headers = buildCorsHeaders(post, LOGIN_REQUIRED_ORIGINS);
    if (headers['access-control-allow-origin'] !== origin || headers.vary !== 'Origin') throw new Error('POST headers failed: ' + origin);
  }
});
Deno.test('KG03: an unknown external origin is not granted CORS access', () => {
  const origin = 'https://kuantia.vercel.app.example.invalid';
  const req = new Request('https://example.invalid/login', { method: 'OPTIONS', headers: { origin } });
  const response = corsPreflightResponse(req, LOGIN_REQUIRED_ORIGINS);
  if (response?.status !== 403 || response.headers.has('access-control-allow-origin')) throw new Error('Unexpected preflight access');
  if (buildCorsHeaders(req, LOGIN_REQUIRED_ORIGINS)['access-control-allow-origin']) throw new Error('Unexpected CORS header');
});
