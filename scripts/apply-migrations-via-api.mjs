// Applies cercoya-app/supabase/migrations to ONE Supabase project through the
// Management API (needs only SUPABASE_ACCESS_TOKEN, no database password) and
// records each file in supabase_migrations.schema_migrations like `supabase db push`.
// Refuses the production project. Skips versions already recorded.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PRODUCTION_REF = "xwfqabjpwmlrxomspvdx";
const ref = process.env.SUPABASE_PROJECT_ID;
const token = process.env.SUPABASE_ACCESS_TOKEN;
const dir = process.argv[2] || "cercoya-app/supabase/migrations";
if (!ref || !token) { console.error("SUPABASE_PROJECT_ID and SUPABASE_ACCESS_TOKEN are required"); process.exit(1); }
if (ref === PRODUCTION_REF) { console.error("Refusing to run against the production project."); process.exit(1); }

async function query(sql) {
  const response = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: sql, read_only: false }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${text.slice(0, 2000)}`);
  return text ? JSON.parse(text) : [];
}
const lit = (s) => "'" + String(s).replace(/'/g, "''") + "'";

await query(`create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);`);
const done = new Set((await query("select version from supabase_migrations.schema_migrations")).map((r) => r.version));
const files = readdirSync(dir).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
let applied = 0;
for (const file of files) {
  const version = file.split("_")[0];
  const name = file.slice(version.length + 1, -4);
  if (done.has(version)) { console.log(`skip    ${file}`); continue; }
  const sql = readFileSync(join(dir, file), "utf8");
  try {
    await query(`begin;\n${sql}\n;\ninsert into supabase_migrations.schema_migrations(version, name, statements) values (${lit(version)}, ${lit(name)}, array[${lit(sql)}]);\ncommit;`);
  } catch (error) {
    console.error(`FAILED  ${file}\n${error.message}`);
    process.exit(1);
  }
  applied++;
  console.log(`applied ${file}`);
}
console.log(`Done: ${applied} applied, ${files.length - applied} already present, ${files.length} total.`);
