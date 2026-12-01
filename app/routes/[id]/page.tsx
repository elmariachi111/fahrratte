import Link from "next/link";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getRoute, setRoutePublic, updateRouteDetails } from "@/lib/rides";
import { getCurrentUser } from "@/lib/session";
import { REGION_CENTRES } from "@/lib/vocab";
import { RideMap } from "../../components/map";

export const dynamic = "force-dynamic";

const when = (d: Date) =>
  d.toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" });

/** A public route (or your own private one). */
export default async function RoutePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const route = await getRoute(id, user?.id);
  if (!route) notFound();
  const mine = user?.id === route.ownerId;

  async function toggle() {
    "use server";
    const me = await getCurrentUser();
    if (!me) return;
    await setRoutePublic(me.id, id, !route!.isPublic);
    revalidatePath(`/routes/${id}`);
  }

  async function saveDetails(formData: FormData) {
    "use server";
    const me = await getCurrentUser();
    if (!me) return;
    await updateRouteDetails(me.id, id, {
      name: String(formData.get("name") ?? ""),
      description: String(formData.get("description") ?? ""),
    });
    revalidatePath(`/routes/${id}`);
  }

  return (
    <>
      <h1>{route.name}</h1>
      <p className="muted">
        {route.distanceKm} km · shared by {route.owner} · start and end trimmed for privacy when imported
      </p>
      {route.description && <p style={{ whiteSpace: "pre-wrap" }}>{route.description}</p>}
      <RideMap pins={[]} lines={[{ id: route.id, coordinates: route.geometry.coordinates }]} centre={REGION_CENTRES.berlin} />
      {mine && (
        <form action={toggle} className="row">
          <span>{route.isPublic ? "Public: anyone can see this route." : "Private: only you can see this route."}</span>
          <button className="secondary">{route.isPublic ? "Make private" : "Make public"}</button>
          <Link href={`/rides/new?route=${route.id}`}>Announce a ride with it</Link>
        </form>
      )}
      {mine && (
        <details className="card">
          <summary>Edit name and description</summary>
          <form action={saveDetails} className="stack" style={{ marginTop: 12 }}>
            <label>Name<input name="name" defaultValue={route.name} required minLength={2} maxLength={120} /></label>
            <label>
              Description
              <textarea
                name="description"
                rows={4}
                defaultValue={route.description}
                placeholder="Mostly quiet roads, one cobbled stretch after Spandau, café at the lake"
              />
            </label>
            <button>Save</button>
          </form>
        </details>
      )}
      {route.rides.length > 0 && (
        <>
          <h2>Rides on this route</h2>
          <ul>
            {route.rides.map((r) => (
              <li key={r.id}><Link href={`/rides/${r.id}`}>{r.title}</Link> <span className="muted">· {when(r.startsAt)}</span></li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
