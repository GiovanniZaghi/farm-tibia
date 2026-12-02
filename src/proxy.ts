import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "spliter_sid";
const PUBLIC = ["/login", "/cadastro"];

/** Checagem otimista: só olha se o cookie existe. A validação real é feita no servidor (requireUser). */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);
  const isPublic = PUBLIC.includes(pathname);

  if (!hasSession && !isPublic) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
