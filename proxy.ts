import { NextResponse, type NextRequest } from "next/server";
import { BASE } from "@/lib/base";

// Standalone domain support. Requests under the basePath arrive with
// nextUrl.basePath set (and pathname stripped); anything else is rewritten onto it.
export function proxy(req: NextRequest) {
  if (req.nextUrl.basePath === BASE) return NextResponse.next();
  const url = req.nextUrl.clone();
  const { pathname } = url;
  url.pathname = `${BASE}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}
