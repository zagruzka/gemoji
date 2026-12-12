export interface HttpsRedirectOptions {
  enabled: boolean;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export function getRequestProtocol(request: Request): "http" | "https" | null {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    const first = forwardedProto.split(",")[0]?.trim().toLowerCase();
    if (first === "http" || first === "https") return first;
  }

  const cfVisitor = request.headers.get("cf-visitor");
  if (cfVisitor) {
    try {
      const parsed = JSON.parse(cfVisitor) as { scheme?: string };
      if (parsed.scheme === "http" || parsed.scheme === "https") {
        return parsed.scheme;
      }
    } catch {
      // Ignore malformed cf-visitor header
    }
  }

  return null;
}

function getEffectiveHost(request: Request, url: URL): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  return (
    forwardedHost?.split(",")[0]?.trim() ||
    request.headers.get("host")?.trim() ||
    url.host
  );
}

function isLocalHost(host: string): boolean {
  const hostname = host.startsWith("[")
    ? host.slice(0, host.indexOf("]") + 1).toLowerCase()
    : host.split(":")[0]!.toLowerCase();
  return LOCAL_HOSTS.has(hostname);
}

export function shouldForceHttps(env: Record<string, string | undefined> = process.env): boolean {
  if (env.FORCE_HTTPS === "true") return true;
  if (env.FORCE_HTTPS === "false") return false;
  return env.NODE_ENV === "production";
}

export function maybeRedirectToHttps(
  request: Request,
  options: HttpsRedirectOptions,
): Response | undefined {
  if (!options.enabled) return undefined;

  const proto = getRequestProtocol(request);
  if (proto !== "http") return undefined;

  const url = new URL(request.url);
  if (url.pathname.startsWith("/.well-known/acme-challenge/")) {
    return undefined;
  }

  const host = getEffectiveHost(request, url);
  if (!host || isLocalHost(host)) return undefined;

  const location = `https://${host}${url.pathname}${url.search}`;
  const status = request.method === "GET" || request.method === "HEAD" ? 301 : 308;
  return new Response(null, {
    status,
    headers: {
      Location: location,
    },
  });
}
