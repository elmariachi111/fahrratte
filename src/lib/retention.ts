/**
 * What happens to each table's rows when a member leaves.
 *
 * - "delete": rows go with the member (all via ON DELETE CASCADE on the owner).
 * - "keep":   rows hold no personal data and stay.
 *
 * `anonymise` (keep a post as "former member") arrives with discussions.
 * tests/retention.test.ts fails if a table in the schema is missing here.
 */
export type RetentionClass = "delete" | "keep";

export const retention = {
  user: { class: "delete", exported: true },
  session: { class: "delete", exported: false },
  account: { class: "delete", exported: false },
  verification: { class: "delete", exported: false },
  passkey: { class: "delete", exported: true },
  profiles: { class: "delete", exported: true },
  consents: { class: "delete", exported: true },
  imports: { class: "delete", exported: true },
  routes: { class: "delete", exported: true },
  rides: { class: "delete", exported: true },
  rsvps: { class: "delete", exported: true },
  agent_tokens: { class: "delete", exported: true },
  deletion_receipts: { class: "keep", exported: false },
} as const satisfies Record<string, { class: RetentionClass; exported: boolean }>;
