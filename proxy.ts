import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, accessToken, requiredPassword } from "@/lib/access";
import { isVisitorId, VISITOR_COOKIE } from "@/lib/sandbox";
import { isShowcase } from "@/lib/showcase";

export async function proxy(request: NextRequest) {
  if (isShowcase()) return openDemo(request);

  const password = requiredPassword();
  if (!password) return NextResponse.next();

  const cookie = request.cookies.get(ACCESS_COOKIE)?.value;
  if (cookie && cookie === (await accessToken(password))) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Enter the demo password first." }, { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

/** Showcase mode: no password, but a random id so each visitor gets their own copy of the sample data. */
function openDemo(request: NextRequest) {
  if (isVisitorId(request.cookies.get(VISITOR_COOKIE)?.value)) return NextResponse.next();
  const id = crypto.randomUUID();
  request.cookies.set(VISITOR_COOKIE, id); // visible to this very request too
  const res = NextResponse.next({ request: { headers: request.headers } });
  res.cookies.set(VISITOR_COOKIE, id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export const config = {
  // Everything except the login page/API and static assets.
  matcher: ["/((?!login|api/login|_next/static|_next/image|favicon.ico).*)"],
};
