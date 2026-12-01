import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/ids";
import { deleteMember, removeImport } from "@/lib/my-data";
import { getCurrentUser } from "@/lib/session";
import { AGENT_SCOPES, generateAgentToken, hashToken } from "@/lib/tokens";
import { cookies } from "next/headers";
import { setHandle } from "@/lib/handles";
import { getProfile, profileFromForm, saveProfile } from "@/lib/profiles";
import { isPlaceholderEmail, TELEGRAM_PROVIDER_ID } from "@/lib/telegram-login";
import { listMyRides, listMyRoutes, setRoutePublic } from "@/lib/rides";
import { REGION_CENTRES } from "@/lib/vocab";
import { AddPasskey } from "../components/add-passkey";
import { RideMap } from "../components/map";
import { ProfileForm } from "../components/profile-form";

export const dynamic = "force-dynamic";

const when = (d: Date) =>
  d.toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" });

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  return user;
}

async function changeHandle(formData: FormData) {
  "use server";
  const user = await requireUser();
  const result = await setHandle(user.id, String(formData.get("handle") ?? ""));
  if (!result.ok) redirect(`/me?error=${encodeURIComponent(result.error)}`);
  revalidatePath("/me");
}

async function saveMyProfile(formData: FormData) {
  "use server";
  const user = await requireUser();
  await saveProfile(user.id, profileFromForm(formData));
  redirect("/me?saved=profile#profile");
}

async function toggleRoute(formData: FormData) {
  "use server";
  const user = await requireUser();
  await setRoutePublic(user.id, String(formData.get("id")), formData.get("public") === "1");
  revalidatePath("/me");
}

async function removePasskey(formData: FormData) {
  "use server";
  const user = await requireUser();
  await getDb()
    .delete(schema.passkey)
    .where(and(eq(schema.passkey.id, String(formData.get("id"))), eq(schema.passkey.userId, user.id)));
  revalidatePath("/me");
}

async function unlinkTelegram() {
  "use server";
  const user = await requireUser();
  // Keep at least one way in: a real email or a passkey.
  const passkeys = await getDb().select({ id: schema.passkey.id }).from(schema.passkey).where(eq(schema.passkey.userId, user.id));
  if (isPlaceholderEmail(user.email) && passkeys.length === 0) {
    redirect(`/me?error=${encodeURIComponent("Add a passkey first, or you couldn't sign in any more.")}`);
  }
  await getDb()
    .delete(schema.account)
    .where(and(eq(schema.account.userId, user.id), eq(schema.account.providerId, TELEGRAM_PROVIDER_ID)));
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

export default async function Me({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; linked?: string }> }) {
  const user = await requireUser();
  const { error, saved, linked } = await searchParams;
  const db = getDb();
  const [myRides, myRoutes, profile, passkeys, telegram, tokens, imports] = await Promise.all([
    listMyRides(user.id),
    listMyRoutes(user.id),
    getProfile(user.id),
    db.select().from(schema.passkey).where(eq(schema.passkey.userId, user.id)),
    db
      .select({ id: schema.account.id })
      .from(schema.account)
      .where(and(eq(schema.account.userId, user.id), eq(schema.account.providerId, TELEGRAM_PROVIDER_ID))),
    db.select().from(schema.agentTokens).where(eq(schema.agentTokens.userId, user.id)).orderBy(desc(schema.agentTokens.createdAt)),
    db.select().from(schema.imports).where(eq(schema.imports.ownerId, user.id)).orderBy(desc(schema.imports.createdAt)),
  ]);
  const now = Date.now() - 2 * 60 * 60 * 1000;
  const upcoming = myRides.filter((r) => r.startsAt.getTime() >= now).reverse();
  const past = myRides.filter((r) => r.startsAt.getTime() < now).slice(0, 20);
  const jar = await cookies();
  const fresh = jar.get("fr_new_token")?.value;
  const origin = process.env.BETTER_AUTH_URL ?? "https://fahrratte.de";

  return (
    <>
      <h1>Hi {user.name}</h1>
      {error && <p className="card">{error}</p>}
      {linked === "telegram" && <p className="card">Telegram is now linked to your account.</p>}

      <section className="card" id="rides">
        <h2>Your rides</h2>
        {upcoming.length === 0 && past.length === 0 && (
          <p className="muted">
            Nothing yet. <a href="/">Find a ride</a> or <a href="/rides/new">announce one</a>.
          </p>
        )}
        {[["Coming up", upcoming], ["Earlier", past]].map(([label, list]) =>
          (list as typeof myRides).length === 0 ? null : (
            <div key={label as string}>
              <h3>{label as string}</h3>
              <ul>
                {(list as typeof myRides).map((r) => (
                  <li key={r.id}>
                    <a href={`/rides/${r.id}${r.hostId === user.id && r.inviteToken ? `?invite=${r.inviteToken}` : ""}`}>{r.title}</a>
                    <span className="muted">
                      {" "}· {when(r.startsAt)} · {r.hostId === user.id ? "you host" : r.status === "maybe" ? "maybe" : "going"}
                      {r.visibility === "unlisted" ? " · invite only" : ""}
                      {r.cancelledAt ? " · cancelled" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ),
        )}
      </section>

      <section className="card">
        <h2>Your handle</h2>
        <p className="muted">This is the only name others see. Never use your real name if you don't want to.</p>
        <form action={changeHandle} className="row">
          <input name="handle" defaultValue={user.name} required />
          <button>Save</button>
        </form>
      </section>

      <section className="card" id="profile">
        <h2>Your riding profile</h2>
        <p className="muted">
          Helps others find riding company that fits. Everything is optional.{" "}
          {profile.visibleToMembers ? (
            <>Members can see it at <a href={`/riders/${encodeURIComponent(user.name)}`}>/riders/{user.name}</a>.</>
          ) : (
            "Only you can see it right now."
          )}
        </p>
        {saved === "profile" && <p>Saved.</p>}
        <ProfileForm profile={profile} action={saveMyProfile} />
      </section>

      <section className="card">
        <h2>How you sign in</h2>
        <p className="muted">
          Email: {isPlaceholderEmail(user.email) ? "none (you joined with Telegram)" : user.email}
        </p>
        <h3>Passkeys</h3>
        {passkeys.length === 0 && <p className="muted">No passkeys yet.</p>}
        <ul>
          {passkeys.map((p) => (
            <li key={p.id}>
              {p.name ?? "Passkey"}
              {p.createdAt ? `, added ${p.createdAt.toISOString().slice(0, 10)}` : ""}
              <form action={removePasskey} style={{ display: "inline", marginLeft: 8 }}>
                <input type="hidden" name="id" value={p.id} />
                <button className="secondary">Remove</button>
              </form>
            </li>
          ))}
        </ul>
        <AddPasskey label={passkeys.length ? "Add another passkey" : "Add a passkey"} />
        <h3>Telegram</h3>
        {telegram.length > 0 ? (
          <form action={unlinkTelegram} className="row">
            <span>Linked.</span>
            <button className="secondary">Unlink Telegram</button>
          </form>
        ) : (
          <p className="muted">
            Not linked. <a href="/me/telegram">Link Telegram</a> to sign in from there too.
          </p>
        )}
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

      <section className="card" id="routes">
        <h2>Your routes</h2>
        <p className="muted">
          Routes are private until you make them public; public routes show on the routes page, the map and for
          agents. A route you attach to a ride is shown to everyone who can see that ride. Removing an import deletes
          every route that came with it.
        </p>
        {myRoutes.length > 0 && (
          <RideMap
            small
            centre={REGION_CENTRES.berlin}
            pins={[]}
            lines={myRoutes.map((r) => ({ id: r.id, coordinates: r.geometry.coordinates }))}
          />
        )}
        {imports.length === 0 && <p>No routes yet. <a href="/import">Import a GPX file</a>.</p>}
        {imports.map((i) => (
          <div key={i.id}>
            <div className="row">
              <strong>{i.source}</strong>
              <span className="muted">imported {i.createdAt.toISOString().slice(0, 10)}</span>
              <form action={dropImport} style={{ display: "inline" }}>
                <input type="hidden" name="id" value={i.id} />
                <button className="secondary">Remove import</button>
              </form>
            </div>
            <ul>
              {myRoutes.filter((r) => r.importId === i.id).map((r) => {
                const rides = myRides.filter((x) => x.routeId === r.id);
                return (
                  <li key={r.id}>
                    <a href={`/routes/${r.id}`}>{r.name}</a>, {r.distanceKm} km
                    <form action={toggleRoute} style={{ display: "inline", marginLeft: 8 }}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="public" value={r.isPublic ? "0" : "1"} />
                      <button className={r.isPublic ? "" : "secondary"} title={r.isPublic ? "Public. Click to make private." : "Private. Click to make public."}>
                        {r.isPublic ? "Public" : "Make public"}
                      </button>
                    </form>
                    {rides.length > 0 && (
                      <span className="muted">
                        {" "}· used on{" "}
                        {rides.map((x, n) => (
                          <span key={x.id}>{n > 0 ? ", " : ""}<a href={`/rides/${x.id}`}>{x.title}</a></span>
                        ))}
                      </span>
                    )}
                    {" "}· <a href={`/rides/new?route=${r.id}`}>Announce a ride with it</a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <p><a href="/import">Import more routes</a></p>
      </section>

      <section className="card">
        <h2>Your data</h2>
        <p><a href="/api/me/export">Download everything we hold about you</a> (JSON).</p>
        <form action={leave} className="stack">
          <label>
            Leave Fahrratte: deletes your account, profile, passkeys, rides, RSVPs, routes, imports and tokens. Type DELETE to confirm.
            <input name="confirm" autoComplete="off" />
          </label>
          <button className="danger">Delete everything</button>
        </form>
      </section>
    </>
  );
}
