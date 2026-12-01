import { NextResponse } from "next/server";
import { exportMemberData } from "@/lib/my-data";
import { getCurrentUser } from "@/lib/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const data = await exportMemberData(user.id);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="fahrratte-export-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
