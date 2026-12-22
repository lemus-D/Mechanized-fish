import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getPool } from "@/lib/db";
import { getFeedPage } from "@/lib/feed";

const skip = !process.env.DATABASE_URL && "DATABASE_URL not set";

before(async () => {
  if (skip) return;
  const pool = getPool();
  await pool.query(readFileSync("db/schema.sql", "utf8"));
  await pool.query("DELETE FROM videos WHERE platform = 'test'");
  for (let i = 0; i < 25; i++) {
    await pool.query(
      `INSERT INTO videos (platform, external_id, language, title, source_url, is_active)
       VALUES ('test', $1, $2, $3, 'https://example.com', $4)`,
      [`t${i}`, i % 5 === 0 ? "en" : "es", `Video ${i}`, i !== 3],
    );
  }
});

after(async () => {
  if (skip) return;
  await getPool().query("DELETE FROM videos WHERE platform = 'test'");
  await getPool().end();
});

async function allPages(seed: string) {
  const ids: string[] = [];
  let offset: number | null = 0;
  while (offset !== null) {
    const page = await getFeedPage("es", seed, offset, 7);
    ids.push(...page.videos.filter((v) => v.platform === ("test" as never)).map((v) => v.externalId));
    offset = page.nextOffset;
  }
  return ids;
}

test("feed pages through every active video in the language exactly once", { skip }, async () => {
  const ids = await allPages("seedA");
  assert.equal(ids.length, 19); // 20 Spanish rows, one inactive
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(!ids.includes("t3"));
  assert.ok(!ids.includes("t0"));
});

test("different seeds shuffle differently", { skip }, async () => {
  const a = await allPages("seedA");
  const b = await allPages("seedB");
  assert.notDeepEqual(a, b);
  assert.deepEqual([...a].sort(), [...b].sort());
});
