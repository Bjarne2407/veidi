// A fixed map of known values, never a URL built from input: no open redirect.
const RETURN_PATHS = new Map<string, "/admin">([["admin", "/admin"]]);

export function returnPath(next: string | string[] | undefined): "/" | "/admin" {
  if (typeof next !== "string") return "/";
  return RETURN_PATHS.get(next) ?? "/";
}
