import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "super-secret-jwt-key-sales-visit-management-2026"
);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow static files & public api routes
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/auth/login") ||
    pathname.startsWith("/uploads") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get("auth_token")?.value;

  let payload: { role?: string; permissions?: string[] } | null = null;
  if (token) {
    try {
      const verified = await jwtVerify(token, JWT_SECRET);
      payload = verified.payload as unknown as { role?: string; permissions?: string[] };
    } catch {
      payload = null;
    }
  }

  // Handle Login Page access
  if (pathname === "/login") {
    if (payload) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.next();
  }

  // Handle Root route "/"
  if (pathname === "/") {
    if (payload) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Check auth for protected routes
  if (!payload) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Seamless redirection from legacy /admin/* and /employee/* routes to unified routes
  if (pathname.startsWith("/admin") || pathname.startsWith("/employee")) {
    let target = pathname
      .replace(/^\/admin/, "")
      .replace(/^\/employee/, "");

    if (target.startsWith("/employees")) {
      target = target.replace("/employees", "/users");
    }

    if (!target || target === "/") {
      target = "/dashboard";
    }

    const redirectUrl = new URL(target, request.url);
    redirectUrl.search = request.nextUrl.search;
    return NextResponse.redirect(redirectUrl);
  }

  // Page-level RBAC route protection (blocks direct URL access)
  if (!pathname.startsWith("/api/")) {
    const roleUpper = (payload.role || "").toUpperCase();
    const perms = Array.isArray(payload.permissions) ? payload.permissions : [];
    const isAdmin = roleUpper === "ADMIN" || perms.includes("*");

    if (!isAdmin) {
      const hasAny = (required: string[]) => required.some((p) => perms.includes(p));

      const routePermissions: Array<{ prefix: string; required: string[] }> = [
        { prefix: "/users", required: ["users.manage"] },
        { prefix: "/roles", required: ["roles.manage"] },
        { prefix: "/email-templates", required: ["email_templates.manage"] },
        { prefix: "/activity", required: ["activity.view"] },
        { prefix: "/reports", required: ["reports.view", "reports.view_all", "reports.export"] },
        { prefix: "/travel-approval", required: ["travel.view", "travel.create", "travel.approve"] },
        { prefix: "/visits", required: ["visits.view", "visits.view_all"] },
        { prefix: "/customers", required: ["customers.view", "customers.view_all"] },
      ];

      for (const rule of routePermissions) {
        if (pathname === rule.prefix || pathname.startsWith(rule.prefix + "/")) {
          if (!hasAny(rule.required)) {
            return NextResponse.redirect(new URL("/dashboard", request.url));
          }
          break;
        }
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
