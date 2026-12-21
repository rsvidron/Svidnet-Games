import type { NextRequest } from "next/server";

/**
 * Return the public origin (scheme + host) the client actually used to
 * reach this app, honoring `x-forwarded-host` and `x-forwarded-proto`
 * that Railway (and other PaaS proxies) set.
 *
 * `request.url` and `request.nextUrl` reflect the *internal* URL Next.js
 * is listening on (e.g. http://localhost:8080 inside the Railway
 * container), so using them to build redirect targets points the browser
 * at the wrong host.
 */
export function originFromRequest(request: NextRequest): string {
  const headers = request.headers;
  const host =
    headers.get("x-forwarded-host") ??
    headers.get("host") ??
    request.nextUrl.host;
  const proto =
    headers.get("x-forwarded-proto") ??
    request.nextUrl.protocol.replace(":", "");
  return `${proto}://${host}`;
}
