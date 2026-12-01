import type { Profile } from "@/lib/profiles";
import { BIKE_TYPES, HOME_AREAS, LANGUAGES, LOOKING_FOR, PACES, REGIONS, type Region } from "@/lib/vocab";

function Checks<T extends string>({ name, options, chosen }: { name: string; options: Record<T, string>; chosen: readonly string[] }) {
  return (
    <div className="row">
      {(Object.entries(options) as [T, string][]).map(([k, v]) => (
        <label key={k} className="check">
          <input type="checkbox" name={name} value={k} defaultChecked={chosen.includes(k)} /> {v}
        </label>
      ))}
    </div>
  );
}

/** The riding profile form (UC3). The action receives the raw FormData; see profileFromForm. */
export function ProfileForm({ profile, action }: { profile: Profile; action: (fd: FormData) => Promise<void> }) {
  const home = profile.homeRegion ? (profile.homeArea ? `${profile.homeRegion}:${profile.homeArea}` : profile.homeRegion) : "";
  return (
    <form action={action} className="stack">
      <label>
        Home area <span className="muted">(a district, never your address)</span>
        <select name="home" defaultValue={home}>
          <option value="">Don't say</option>
          {(Object.keys(REGIONS) as Region[]).map((r) => (
            <optgroup key={r} label={REGIONS[r]}>
              <option value={r}>Somewhere in {REGIONS[r]}</option>
              {HOME_AREAS[r].map((a) => (
                <option key={a} value={`${r}:${a}`}>{a}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label>
        Usual pace
        <select name="pace" defaultValue={profile.pace ?? ""}>
          <option value="">Don't say</option>
          {Object.entries(PACES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <fieldset>
        <legend>Bikes you ride</legend>
        <Checks name="bikeTypes" options={BIKE_TYPES} chosen={profile.bikeTypes} />
      </fieldset>
      <fieldset>
        <legend>Languages you're happy to chat in</legend>
        <Checks name="languages" options={LANGUAGES} chosen={profile.languages} />
      </fieldset>
      <fieldset>
        <legend>What you're looking for</legend>
        <Checks name="lookingFor" options={LOOKING_FOR} chosen={profile.lookingFor} />
      </fieldset>
      <label className="check">
        <input type="checkbox" name="visibleToMembers" defaultChecked={profile.visibleToMembers} /> Show this profile
        to other signed-in members (off by default)
      </label>
      <button type="submit">Save profile</button>
    </form>
  );
}
