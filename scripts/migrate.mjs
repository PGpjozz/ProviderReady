// Runs before each build on Vercel: applies new migrations, then lets the app role sign in.
import { execFileSync } from "node:child_process";
import pg from "pg";
import { appPassword } from "../server/dburl.mjs";

if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
  console.log("Only production builds may change the database. Skipping.");
  process.exit(0);
}
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Connect a Neon database to this Vercel project.");
execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit", env: { ...process.env, DATABASE_URL: url, DATABASE_OWNER_URL: url } });
const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query(`ALTER ROLE providerready_app LOGIN PASSWORD ${client.escapeLiteral(appPassword(process.env.BETTER_AUTH_SECRET))}`);
const { rows } = await client.query("SELECT rolsuper OR rolbypassrls AS unsafe FROM pg_roles WHERE rolname = 'providerready_app'");
if (rows[0].unsafe) throw new Error("The app role can bypass row-level security. Stopping.");
await client.end();
console.log("Database is ready.");
