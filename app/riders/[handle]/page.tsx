import { notFound, redirect } from "next/navigation";
import { getMemberProfile } from "@/lib/profiles";
import { getCurrentUser } from "@/lib/session";
import { BIKE_TYPES, LANGUAGES, LOOKING_FOR, PACES, REGIONS } from "@/lib/vocab";

export const dynamic = "force-dynamic";

/** A member's riding profile, for signed-in members only, and only if they opted in. */
export default async function Rider({ params }: { params: Promise<{ handle: string }> }) {
  if (!(await getCurrentUser())) redirect("/signin");
  const { handle } = await params;
  const p = await getMemberProfile(decodeURIComponent(handle));
  if (!p) notFound();
  const list = <K extends string>(keys: K[], names: Record<K, string>) => keys.map((k) => names[k]).join(", ") || "—";
  return (
    <>
      <h1>{p.handle}</h1>
      <p className="muted">Member since {p.memberSince.toISOString().slice(0, 7)}</p>
      <div className="card">
        <p>Home area: {p.homeRegion ? `${p.homeArea ?? "somewhere"} (${REGIONS[p.homeRegion]})` : "—"}</p>
        <p>Usual pace: {p.pace ? PACES[p.pace] : "—"}</p>
        <p>Rides: {list(p.bikeTypes, BIKE_TYPES)}</p>
        <p>Speaks: {list(p.languages, LANGUAGES)}</p>
        <p>Looking for: {list(p.lookingFor, LOOKING_FOR)}</p>
      </div>
    </>
  );
}
