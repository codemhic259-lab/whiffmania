/**
 * Minimal start.gg GraphQL client shared by the fetch scripts.
 *
 * Security: the token is passed in by the caller (read from the environment), sent only
 * to api.start.gg over https, and never logged or written to disk.
 */
const API = 'https://api.start.gg/gql/alpha';
const REQUEST_TIMEOUT_MS = 20_000;

/** ~66 requests/min, inside start.gg's 80/min limit. */
export const DELAY_BETWEEN_REQUESTS_MS = 900;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** True for start.gg's "query too complex / too many objects" errors. */
export const isComplexityError = (err) => /complexity|1000 objects|too many/i.test(err?.message);

/**
 * Worth retrying: network failures, timeouts, rate limits and server errors. A GraphQL
 * validation error (bad argument, unknown field) fails the same way every time.
 */
export const isRetryable = (err) =>
  !String(err?.message).startsWith('start.gg error') ||
  /rate limit|too many requests|timeout|internal/i.test(err.message);

export async function gql(token, query, variables) {
  const response = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.json();
  if (body.errors?.length) {
    throw new Error(`start.gg error: ${body.errors.map((e) => e.message).join('; ')}`);
  }
  return body.data ?? {};
}

/**
 * gql() with spacing and retries for rate limits / network blips (long-running jobs).
 * Complexity errors are not retried here: the caller should shrink the page instead.
 */
export async function gqlPolite(token, query, variables, { retries = 4 } = {}) {
  for (let attempt = 0; ; attempt++) {
    await sleep(DELAY_BETWEEN_REQUESTS_MS);
    try {
      return await gql(token, query, variables);
    } catch (err) {
      if (isComplexityError(err) || !isRetryable(err) || attempt >= retries) throw err;
      const wait = /429|rate limit/i.test(err.message) ? 60_000 : 5_000 * (attempt + 1);
      console.warn(`[start.gg] ${err.message}; retrying in ${wait / 1000}s`);
      await sleep(wait);
    }
  }
}
