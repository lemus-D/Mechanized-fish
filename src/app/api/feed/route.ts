import type { NextRequest } from "next/server";
import { getFeedPage } from "@/lib/feed";
import { isLanguage } from "@/lib/languages";

const PAGE_SIZE = 10;

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const lang = params.get("lang");
  const seed = params.get("seed") ?? "";
  const offset = Number(params.get("offset") ?? "0");

  if (!isLanguage(lang)) return Response.json({ error: "invalid lang" }, { status: 400 });
  if (!/^[A-Za-z0-9]{1,32}$/.test(seed)) return Response.json({ error: "invalid seed" }, { status: 400 });
  if (!Number.isInteger(offset) || offset < 0 || offset > 100_000) {
    return Response.json({ error: "invalid offset" }, { status: 400 });
  }

  try {
    return Response.json(await getFeedPage(lang, seed, offset, PAGE_SIZE));
  } catch (err) {
    console.error("feed query failed", err);
    return Response.json({ error: "feed unavailable" }, { status: 500 });
  }
}
