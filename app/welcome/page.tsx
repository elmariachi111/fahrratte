import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { HANDLE_RULE, setHandle } from "@/lib/handles";
import { AddPasskey } from "../components/add-passkey";

export const dynamic = "force-dynamic";

async function pickHandle(formData: FormData) {
  "use server";
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  const result = await setHandle(user.id, String(formData.get("handle") ?? ""));
  redirect(result.ok ? "/welcome?saved=1" : `/welcome?error=${encodeURIComponent(result.error)}`);
}

export default async function Welcome({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  const { saved, error } = await searchParams;
  return (
    <>
      <h1>Welcome to Fahrratte</h1>
      <section className="card">
        <h2>1. Your handle</h2>
        <p className="muted">
          This is the only name other riders see. We picked <strong>{user.name}</strong> for you. Keep it or choose
          your own ({HANDLE_RULE}). No real name needed.
        </p>
        <form action={pickHandle} className="row">
          <input name="handle" defaultValue={user.name} required />
          <button>{saved ? "Saved" : "Use this handle"}</button>
        </form>
        {error && <p>{error}</p>}
      </section>
      <section className="card">
        <h2>2. Sign in faster next time (optional)</h2>
        <p className="muted">A passkey uses your phone's or laptop's screen lock. No email round trip.</p>
        <AddPasskey />
      </section>
      <section className="card">
        <h2>3. Off you go</h2>
        <p>
          <Link href="/">Find a ride</Link> · <Link href="/me#profile">Tell others how you like to ride</Link> ·{" "}
          <Link href="/rides/new">Announce a ride</Link>
        </p>
      </section>
    </>
  );
}
