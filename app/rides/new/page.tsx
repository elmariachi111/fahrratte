import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { createRide, newRideSchema } from "@/lib/rides";
import { getCurrentUser } from "@/lib/session";
import { berlinLocalToDate } from "@/lib/time";
import { BIKE_TYPES, PACES, REGION_CENTRES, REGIONS, SURFACES } from "@/lib/vocab";
import { PinPicker } from "../../components/map";
import { RoutePicker } from "../../components/route-picker";

export const dynamic = "force-dynamic";

async function create(formData: FormData) {
  "use server";
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  const opt = (k: string) => {
    const v = String(formData.get(k) ?? "").trim();
    return v === "" ? undefined : v;
  };
  const parsed = newRideSchema.safeParse({
    title: opt("title"),
    description: opt("description") ?? "",
    region: opt("region"),
    // datetime-local has no zone; riders mean Berlin time.
    startsAt: opt("startsAt") ? berlinLocalToDate(String(opt("startsAt"))) : undefined,
    meetingPoint: opt("meetingPoint"),
    meetingLat: opt("meetingLat"),
    meetingLng: opt("meetingLng"),
    distanceKm: opt("distanceKm"),
    pace: opt("pace"),
    surface: opt("surface"),
    bikeTypes: formData.getAll("bikeTypes").map(String),
    beginnerFriendly: formData.get("beginnerFriendly") === "on",
    noDrop: formData.get("noDrop") === "on",
    maxRiders: opt("maxRiders"),
    visibility: opt("visibility"),
    whatsappEventUrl: opt("whatsappEventUrl"),
    routeId: opt("routeId"),
    routeUrl: opt("routeUrl"),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    redirect(`/rides/new?error=${encodeURIComponent(`${issue.path.join(".")}: ${issue.message}`)}`);
  }
  const { id, inviteToken } = await createRide(user.id, parsed.data);
  redirect(inviteToken ? `/rides/${id}?invite=${inviteToken}&created=1` : `/rides/${id}`);
}

export default async function NewRide({ searchParams }: { searchParams: Promise<{ error?: string; route?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  const { error, route } = await searchParams;
  const routes = await getDb()
    .select({ id: schema.routes.id, name: schema.routes.name, distanceKm: schema.routes.distanceKm })
    .from(schema.routes)
    .where(eq(schema.routes.ownerId, user.id))
    .orderBy(desc(schema.routes.createdAt));
  return (
    <>
      <h1>Announce a ride</h1>
      {error && <p className="card">Please check the form. {error}</p>}
      <form className="stack" action={create}>
        <label>Title<input name="title" required placeholder="Easy Sunday loop around Tegeler See" /></label>
        <label>When (Berlin time)<input name="startsAt" type="datetime-local" required /></label>
        <label>Meeting point<input name="meetingPoint" required placeholder="S Tegel, exit Gorkistraße" /></label>
        <PinPicker centre={REGION_CENTRES.berlin} />
        <label>
          Region
          <select name="region" defaultValue="berlin">
            {Object.entries(REGIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <div className="filters">
          <label>
            Pace
            <select name="pace" defaultValue="relaxed">
              {Object.entries(PACES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>
            Surface
            <select name="surface" defaultValue="paved">
              {Object.entries(SURFACES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>Distance (km)<input name="distanceKm" type="number" min="1" step="0.5" placeholder="from route" /></label>
          <label>Max riders<input name="maxRiders" type="number" min="1" placeholder="no limit" /></label>
        </div>
        <fieldset>
          <legend>Suits these bikes (leave empty for any bike)</legend>
          <div className="row">
            {Object.entries(BIKE_TYPES).map(([k, v]) => (
              <label key={k} className="check"><input type="checkbox" name="bikeTypes" value={k} /> {v}</label>
            ))}
          </div>
        </fieldset>
        <label>
          Link to the route (optional)
          <input name="routeUrl" type="url" placeholder="https://www.komoot.com/tour/…" />
          <span className="muted">
            Planned it on Komoot, Strava, Ride with GPS or elsewhere? Paste the share link. Riders open it there, no
            copy needed here.
          </span>
        </label>
        <RoutePicker routes={routes} initialRouteId={routes.some((r) => r.id === route) ? route : undefined} />
        <fieldset>
          <legend>Who can see it</legend>
          <label className="check">
            <input type="radio" name="visibility" value="public" defaultChecked /> Public: on the list, the map and for
            agents
          </label>
          <label className="check">
            <input type="radio" name="visibility" value="unlisted" /> Invite link only: you get a link to share
          </label>
          <p className="muted">Group rides come with groups.</p>
        </fieldset>
        <label>WhatsApp event or group link (optional)<input name="whatsappEventUrl" type="url" /></label>
        <label>Description<textarea name="description" rows={4} placeholder="Café stop, back by 14:00, everyone welcome" /></label>
        <label className="check"><input name="beginnerFriendly" type="checkbox" defaultChecked /> Beginner friendly</label>
        <label className="check"><input name="noDrop" type="checkbox" defaultChecked /> No-drop: nobody gets left behind</label>
        <button type="submit">Announce</button>
      </form>
    </>
  );
}
