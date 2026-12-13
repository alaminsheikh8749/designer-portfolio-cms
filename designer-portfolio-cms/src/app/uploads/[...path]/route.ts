import type { NextRequest } from "next/server";

const DJANGO = process.env.VERCEL
  ? "https://designer-portfolio-cms.onrender.com"
  : (process.env.DJANGO_INTERNAL_URL ?? "http://host.docker.internal:8000");

type Context = { params: Promise<{ path: string[] }> };

async function proxy(request: NextRequest, context: Context, head = false) {
  const { path } = await context.params;
  const query = request.nextUrl.search;
  const target = `${DJANGO}/uploads/${path.map(encodeURIComponent).join("/")}${query}`;

  const upstream = await fetch(target, { cache: "no-store" });
  const headers = new Headers();
  const contentType = upstream.headers.get("content-type");
  headers.set("content-type", contentType ?? "application/octet-stream");
  headers.set("cache-control", "public, max-age=31536000, immutable");

  return new Response(head ? null : upstream.body, {
    status: upstream.status,
    headers,
  });
}

export async function GET(request: NextRequest, context: Context) {
  return proxy(request, context);
}

export async function HEAD(request: NextRequest, context: Context) {
  return proxy(request, context, true);
}
