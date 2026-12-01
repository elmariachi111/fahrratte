/** Interprets "YYYY-MM-DDTHH:mm" (from <input type="datetime-local">) as Europe/Berlin time. */
export function berlinLocalToDate(local: string): Date {
  const guess = new Date(`${local}:00Z`);
  if (Number.isNaN(guess.getTime())) throw new Error("invalid date");
  const name = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Berlin", timeZoneName: "longOffset" })
    .formatToParts(guess)
    .find((p) => p.type === "timeZoneName")?.value; // e.g. "GMT+01:00"
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name ?? "");
  const offsetMinutes = m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
  return new Date(guess.getTime() - offsetMinutes * 60_000);
}
