import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { createRide, newRideSchema, PACES, REGIONS } from "@/lib/rides";
import { getCurrentUser } from "@/lib/session";
import { berlinLocalToDate } from "@/lib/time";

export const dynamic = "force-dynamic";

async function create(formData: FormData) {
  "use server";
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  const opt = (k: string) => {
    const v = String(formData.get(k) ?? "").trim();
    return v === "" ? undefined : v;
  };
  const input = newRideSchema.parse({
    title: opt("title"),
    description: opt("description") ?? "",
    region: opt("region"),
    // datetime-local has no zone; riders mean Berlin time.
    startsAt: opt("startsAt") ? berlinLocalToDate(String(opt("startsAt"))) : undefined,
    meetingPoint: opt("meetingPoint"),
    distanceKm: opt("distanceKm"),
    pace: opt("pace"),
    beginnerFriendly: formData.get("beginnerFriendly") === "on",
    noDrop: formData.get("noDrop") === "on",
    maxRiders: opt("maxRiders"),
    whatsappEventUrl: opt("whatsappEventUrl"),
    routeId: opt("routeId"),
  });
  const id = await createRide(user.id, input);
  redirect(`/rides/${id}`);
}


export default async function NewRide() {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  const routes = await getDb()
    .select({ id: schema.routes.id, name: schema.routes.name, distanceKm: schema.routes.distanceKm })
    .from(schema.routes)
    .where(eq(schema.routes.ownerId, user.id))
    .orderBy(desc(schema.routes.createdAt));
  return (
    <>
      <h1>Announce a ride</h1>
      <form className="stack" action={create}>
        <label>Title<input name="title" required placeholder="Easy Sunday loop around Tegeler See" /></label>
        <label>When (Berlin time)<input name="startsAt" type="datetime-local" required /></label>
        <label>Meeting point<input name="meetingPoint" required placeholder="S Tegel, exit Gorkistraße" /></label>
        <label>
          Region
          <select name="region" defaultValue="berlin">
            {Object.entries(REGIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>
          Pace
          <select name="pace" defaultValue="relaxed">
            {Object.entries(PACES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Distance (km, optional)<input name="distanceKm" type="number" min="1" step="0.5" /></label>
        <label>Max riders (optional)<input name="maxRiders" type="number" min="1" /></label>
        {routes.length > 0 && (
          <label>
            Route (optional)
            <select name="routeId" defaultValue="">
              <option value="">No route</option>
              {routes.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.distanceKm} km)</option>)}
            </select>
          </label>
        )}
        <label>WhatsApp event or group link (optional)<input name="whatsappEventUrl" type="url" /></label>
        <label>Description<textarea name="description" rows={4} placeholder="Café stop, back by 14:00, everyone welcome" /></label>
        <label className="row"><input name="beginnerFriendly" type="checkbox" defaultChecked /> Beginner friendly</label>
        <label className="row"><input name="noDrop" type="checkbox" defaultChecked /> No-drop: nobody gets left behind</label>
        <button type="submit">Announce</button>
      </form>
    </>
  );
}
