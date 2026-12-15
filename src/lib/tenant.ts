export type HostContext =
  | { mode: "admin" }
  | { mode: "tenant"; slug: string }
  | { mode: "root" };

/**
 * Resolves whether the incoming request Host is:
 * - admin.<domain> -> super-admin portal
 * - <slug>.<domain> -> university tenant portal
 * - <domain> / localhost -> root landing
 */
export function getHostContext(rawHost: string | null | undefined): HostContext {
  if (!rawHost) return { mode: "root" };
  const hostname = rawHost.split(":")[0].trim().toLowerCase();
  if (!hostname || hostname === "127.0.0.1" || hostname === "localhost") {
    return { mode: "root" };
  }

  const configuredRoot = process.env.ROOT_DOMAIN?.split(":")[0].trim().toLowerCase();
  const knownRoots = [
    configuredRoot,
    "badhon.ml204.online",
    "localhost",
  ].filter((v): v is string => Boolean(v));

  for (const root of knownRoots) {
    if (hostname === root || hostname === `www.${root}`) {
      return { mode: "root" };
    }
    if (hostname.endsWith(`.${root}`)) {
      const sub = hostname.slice(0, -(root.length + 1));
      if (!sub || sub === "www") return { mode: "root" };
      if (sub === "admin") return { mode: "admin" };
      // Support first label if nested (e.g., du.badhon.ml204.online)
      const firstLabel = sub.split(".")[0];
      return firstLabel === "admin"
        ? { mode: "admin" }
        : { mode: "tenant", slug: firstLabel };
    }
  }

  // Generic *.domain.tld fallback for future custom domains (e.g., du.abc.com, admin.abc.com)
  const parts = hostname.split(".");
  if (parts.length >= 3) {
    const sub = parts[0];
    if (sub === "www") return { mode: "root" };
    if (sub === "admin") return { mode: "admin" };
    return { mode: "tenant", slug: sub };
  }

  return { mode: "root" };
}
