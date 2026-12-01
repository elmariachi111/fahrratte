import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getRide, PACES, REGIONS, setRsvp } from "@/lib/rides";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function RidePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [ride, user] = await Promise.all([getRide(id), getCurrentUser()]);
  if (!ride) notFound();
  const mine = user ? ride.riders.find((r) => r.userId === user.id) : undefined;

  async function rsvp(formData: FormData) {
    "use server";
    const me = await getCurrentUser();
    if (!me) redirect("/signin");
    const status = String(formData.get("status")) as "going" | "maybe" | "none";
    await setRsvp(id, me.id, status);
    revalidatePath(`/rides/${id}`);
  }

  return (
    <>
      <h1>{ride.title}</h1>
      <p className="muted">
        {ride.startsAt.toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "full", timeStyle: "short" })} ·{" "}
        {ride.meetingPoint} · {REGIONS[ride.region]}
      </p>
      <div>
        {ride.beginnerFriendly && <span className="tag">beginner friendly</span>}
        {ride.noDrop && <span className="tag">no-drop</span>}
        <span className="tag">{PACES[ride.pace]}</span>
        {ride.distanceKm && <span className="tag">{ride.distanceKm} km</span>}
      </div>
      {ride.cancelledAt && <p><strong>This ride was cancelled.</strong></p>}
      {ride.description && <p style={{ whiteSpace: "pre-wrap" }}>{ride.description}</p>}
      {ride.route && (
        <div className="card">
          Route: <strong>{ride.route.name}</strong>, {ride.route.distanceKm} km{" "}
          <span className="muted">(start and end trimmed for privacy)</span>
        </div>
      )}
      {ride.whatsappEventUrl && (
        <p>
          <a href={ride.whatsappEventUrl} rel="noopener noreferrer">Open the WhatsApp event</a>
        </p>
      )}
      <h2>Who's coming</h2>
      <p>
        {ride.riders.length === 0
          ? "Nobody yet."
          : ride.riders.map((r) => `${r.handle}${r.status === "maybe" ? " (maybe)" : ""}`).join(", ")}
        {ride.maxRiders ? <span className="muted"> · max {ride.maxRiders}</span> : null}
      </p>
      <p className="muted">Hosted by {ride.host}</p>
      {!ride.cancelledAt && (
        user ? (
          <form action={rsvp} className="row">
            <button name="status" value="going" className={mine?.status === "going" ? "" : "secondary"}>I'm in</button>
            <button name="status" value="maybe" className={mine?.status === "maybe" ? "" : "secondary"}>Maybe</button>
            {mine && <button name="status" value="none" className="secondary">Can't make it</button>}
          </form>
        ) : (
          <p><a href="/signin">Sign in to join</a>, or ask your agent to RSVP for you.</p>
        )
      )}
    </>
  );
}
