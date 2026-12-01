import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getRide, setRsvp } from "@/lib/rides";
import { getCurrentUser } from "@/lib/session";
import { BIKE_TYPES, PACES, REGION_CENTRES, REGIONS, SURFACES } from "@/lib/vocab";
import { RideMap } from "../../components/map";
import { routePlatformName } from "@/lib/route-links";

export const dynamic = "force-dynamic";

export default async function RidePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ invite?: string; created?: string }>;
}) {
  const { id } = await params;
  const { invite, created } = await searchParams;
  const user = await getCurrentUser();
  const ride = await getRide(id, { userId: user?.id, invite });
  if (!ride) notFound();
  const isHost = user?.id === ride.hostId;
  const origin = process.env.BETTER_AUTH_URL ?? "https://fahrratte.de";
  const inviteUrl = ride.inviteToken ? `${origin}/rides/${ride.id}?invite=${ride.inviteToken}` : null;
  const pins = ride.meetingLat !== null && ride.meetingLng !== null
    ? [{ id: ride.id, lat: ride.meetingLat, lng: ride.meetingLng, title: "Meeting point", subtitle: ride.meetingPoint }]
    : [];
  const routeGeometry = ride.route?.geometry as { coordinates: [number, number][] } | undefined;
  const lines = routeGeometry ? [{ id: ride.route!.id, coordinates: routeGeometry.coordinates }] : [];
  const mine = user ? ride.riders.find((r) => r.userId === user.id) : undefined;

  async function rsvp(formData: FormData) {
    "use server";
    const me = await getCurrentUser();
    if (!me) redirect("/signin");
    const status = String(formData.get("status")) as "going" | "maybe" | "none";
    await setRsvp(id, me.id, status, invite);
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
        <span className="tag">{SURFACES[ride.surface]}</span>
        {ride.distanceKm && <span className="tag">{ride.distanceKm} km</span>}
        {ride.bikeTypes.length > 0 && (
          <span className="tag">{ride.bikeTypes.map((b) => BIKE_TYPES[b as keyof typeof BIKE_TYPES] ?? b).join(", ")}</span>
        )}
        {ride.visibility === "unlisted" && <span className="tag">invite only</span>}
      </div>
      {isHost && inviteUrl && (
        <div className="card">
          {created ? "Your ride is up. " : ""}Only people with this link can see and join it:{" "}
          <code style={{ wordBreak: "break-all" }}>{inviteUrl}</code>
        </div>
      )}
      {(pins.length > 0 || lines.length > 0) && (
        <RideMap pins={pins} lines={lines} centre={REGION_CENTRES[ride.region]} small />
      )}
      {ride.cancelledAt && <p><strong>This ride was cancelled.</strong></p>}
      {ride.description && <p style={{ whiteSpace: "pre-wrap" }}>{ride.description}</p>}
      {ride.route && (
        <div className="card">
          Route:{" "}
          <strong>
            {ride.route.isPublic || isHost ? <a href={`/routes/${ride.route.id}`}>{ride.route.name}</a> : ride.route.name}
          </strong>
          , {ride.route.distanceKm} km <span className="muted">(start and end trimmed for privacy)</span>
          {ride.route.description && <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>{ride.route.description}</p>}
        </div>
      )}
      {ride.routeUrl && (
        <p>
          <a href={ride.routeUrl} rel="noopener noreferrer nofollow" target="_blank">
            Open the route on {routePlatformName(ride.routeUrl)}
          </a>
        </p>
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
