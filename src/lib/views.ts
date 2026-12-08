// The site has four views: the public site, the member view, the operator
// view and the admin view. Which one a page belongs to comes from its address.

export type View = "public" | "member" | "operator" | "admin";

export function viewOf(path: string): View {
  if (path === "/operator" || path.startsWith("/operator/")) return "operator";
  if (path === "/admin" || path.startsWith("/admin/")) return "admin";
  if (["/dashboard", "/requests", "/review", "/profile"].some((p) => path === p || path.startsWith(`${p}/`))) return "member";
  return "public";
}
