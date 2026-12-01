import { NextResponse } from "next/server";
import { storeCleanPackage } from "@/lib/imports";
import { getCurrentUser } from "@/lib/session";

const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_BYTES) return NextResponse.json({ error: "package too large" }, { status: 413 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "expected JSON" }, { status: 400 });
  }
  const result = await storeCleanPackage(user.id, body);
  return NextResponse.json(result, { status: result.ok ? 201 : 422 });
}
