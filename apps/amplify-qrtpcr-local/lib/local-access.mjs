export function allowedRequest(request, port) {
  const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  const host = request.headers.host;
  if (!allowedHosts.has(host)) return false;
  if (!request.url?.startsWith("/") || request.url.startsWith("//")) return false;
  const opensWorkbench = request.method === "GET" &&
    request.headers["sec-fetch-mode"] === "navigate" &&
    request.headers["sec-fetch-dest"] === "document" &&
    new URL(request.url, "http://localhost").pathname === "/";
  if (request.headers["sec-fetch-site"] === "cross-site" && !opensWorkbench) return false;
  const origin = request.headers.origin;
  return !origin || origin === `http://${host}`;
}
