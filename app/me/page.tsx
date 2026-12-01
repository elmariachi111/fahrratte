import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { deleteMember, removeImport } from "@/lib/my-data";
import { getCurrentUser } from "@/lib/session";
import { AGENT_SCOPES, generateAgentToken, hashToken } from "@/lib/tokens";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  return user;
}

async function setHandle(formData: FormData) {
  "use server";
  const user = await requireUser();
  const handle = String(formData.get("handle") ?? "").trim();
  if (!/^[\p{L}\p{N}_.-]{2,30}$/u.test(handle)) throw new Error("2–30 letters, digits, _ . -");
  await getDb().update(schema.user).set({ name: handle, updatedAt: new Date() }).where(eq(schema.user.id, user.id));
  revalidatePath("/me");
}

async function createToken(formData: FormData) {
  "use server";
  const user = await requireUser();
  const label = String(formData.get("label") ?? "").trim().slice(0, 60) || "My agent";
  const token = generateAgentToken();
  await getDb().insert(schema.agentTokens).values({
    id: newId("tok"),
    userId: user.id,
    label,
    tokenHash: await hashToken(token),
    scopes: [...AGENT_SCOPES],
  });
  // Shown exactly once, then gone.
  (await cookies()).set("fr_new_token", token, { httpOnly: true, maxAge: 60, path: "/me", sameSite: "strict" });
  revalidatePath("/me");
}

async function revokeToken(formData: FormData) {
  "use server";
  const user = await requireUser();
  const id = String(formData.get("id"));
  await getDb()
    .update(schema.agentTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(schema.agentTokens.id, id), eq(schema.agentTokens.userId, user.id)));
  revalidatePath("/me");
}

async function dropImport(formData: FormData) {
  "use server";
  const user = await requireUser();
  await removeImport(user.id, String(formData.get("id")));
  revalidatePath("/me");
}

async function leave(formData: FormData) {
  "use server";
  const user = await requireUser();
  if (formData.get("confirm") !== "DELETE") throw new Error('type DELETE to confirm');
  const { receipt, receiptHash } = await deleteMember(user.id);
  const jar = await cookies();
  jar.set("fr_receipt", JSON.stringify({ ...receipt, receiptHash }), { maxAge: 600, path: "/goodbye" });
  redirect("/goodbye");
}

export default async function Me() {
  const user = await requireUser();
  const db = getDb();
  const [tokens, imports] = await Promise.all([
    db.select().from(schema.agentTokens).where(eq(schema.agentTokens.userId, user.id)).orderBy(desc(schema.agentTokens.createdAt)),
    db.select().from(schema.imports).where(eq(schema.imports.ownerId, user.id)).orderBy(desc(schema.imports.createdAt)),
  ]);
  const jar = await cookies();
  const fresh = jar.get("fr_new_token")?.value;
  const origin = process.env.BETTER_AUTH_URL ?? "https://fahrratte.de";

  return (
    <>
      <h1>Hi {user.name}</h1>

      <section className="card">
        <h2>Your handle</h2>
        <p className="muted">This is the only name others see. Never use your real name if you don't want to.</p>
        <form action={setHandle} className="row">
          <input name="handle" defaultValue={user.name} required />
          <button>Save</button>
        </form>
      </section>

      <section className="card">
        <h2>Agents</h2>
        <p className="muted">
          Let your AI agent find rides and RSVP for you. Add this MCP server to your agent with a token below:{" "}
          <code>{origin}/api/mcp</code>
        </p>
        {fresh && (
          <p>
            New token, copy it now, it won't be shown again: <code>{fresh}</code>
          </p>
        )}
        <form action={createToken} className="row">
          <input name="label" placeholder="e.g. Claude on my laptop" />
          <button>Create token</button>
        </form>
        <ul>
          {tokens.map((t) => (
            <li key={t.id}>
              {t.label} · {t.scopes.join(", ")} · {t.revokedAt ? "revoked" : t.lastUsedAt ? `last used ${t.lastUsedAt.toISOString().slice(0, 10)}` : "never used"}
              {!t.revokedAt && (
                <form action={revokeToken} style={{ display: "inline", marginLeft: 8 }}>
                  <input type="hidden" name="id" value={t.id} />
                  <button className="secondary">Revoke</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Your imports</h2>
        <p className="muted">Removing an import deletes every route that came with it.</p>
        {imports.length === 0 && <p>No imports yet. <a href="/import">Import a route</a>.</p>}
        <ul>
          {imports.map((i) => (
            <li key={i.id}>
              {i.source}, {i.itemCount} route(s), {i.createdAt.toISOString().slice(0, 10)} via {i.cleanerName} {i.cleanerVersion}
              <form action={dropImport} style={{ display: "inline", marginLeft: 8 }}>
                <input type="hidden" name="id" value={i.id} />
                <button className="secondary">Remove</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Your data</h2>
        <p><a href="/api/me/export">Download everything we hold about you</a> (JSON).</p>
        <form action={leave} className="stack">
          <label>
            Leave Fahrratte: deletes your account, rides, RSVPs, routes, imports and tokens. Type DELETE to confirm.
            <input name="confirm" autoComplete="off" />
          </label>
          <button className="danger">Delete everything</button>
        </form>
      </section>
    </>
  );
}
