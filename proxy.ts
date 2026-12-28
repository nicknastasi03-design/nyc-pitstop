import { NextResponse, type NextRequest } from "next/server";
import { BASE } from "@/lib/base";

// Standalone domain support. Requests under the basePath arrive with
// nextUrl.basePath set (and pathname stripped); anything else is rewritten onto it.
export function proxy(req: NextRequest) {
  if (req.nextUrl.basePath === BASE) return NextResponse.next();
  const url = req.nextUrl.clone();
  const { pathname } = url;
  // One address per tool for search engines: the live standalone front doors go to the hub page.
  // The hub itself only asks for paths under BASE, so this can't loop.
  if (pathname === "/" && process.env.VERCEL_ENV === "production") {
    return NextResponse.redirect(`https://nycnow.app${BASE}${url.search}`, 308);
  }
  url.pathname = `${BASE}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}
