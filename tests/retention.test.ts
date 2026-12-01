import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { retention } from "@/lib/retention";

const tables = (Object.values(schema) as unknown[]).filter((v): v is PgTable => v instanceof PgTable);

describe("retention registry", () => {
  it("lists every table in the schema", () => {
    const names = tables.map((t) => getTableConfig(t).name).sort();
    expect(Object.keys(retention).sort()).toEqual(names);
  });

  it("deletes every row linked to a member when the member is deleted", () => {
    for (const table of tables) {
      const cfg = getTableConfig(table);
      const toUser = cfg.foreignKeys.filter((fk) => getTableConfig(fk.reference().foreignTable).name === "user");
      for (const fk of toUser) {
        expect(fk.onDelete, `${cfg.name} → user`).toBe("cascade");
      }
      const cls = retention[cfg.name as keyof typeof retention].class;
      if (toUser.length > 0) expect(cls, cfg.name).toBe("delete");
    }
  });
});
