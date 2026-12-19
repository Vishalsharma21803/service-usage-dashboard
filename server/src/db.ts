import { readFile } from "node:fs/promises";
import { MongoClient, type Collection, type Db } from "mongodb";
import { clean } from "./clean.ts";
import type { DataIssue, RawRow, UsageRow } from "./types.ts";

const MONGO_URL = process.env.MONGO_URL ?? "mongodb://localhost:27017";
const DATA_FILE = new URL("../../data/service-usage.json", import.meta.url);

export interface Store {
  db: Db;
  usage: Collection<UsageRow>;
  issues: Collection<DataIssue>;
}

export async function connect(): Promise<Store> {
  const client = new MongoClient(MONGO_URL, { serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  const db = client.db("service_usage");
  return { db, usage: db.collection("usage_daily"), issues: db.collection("data_issues") };
}

/** Rebuilds both collections from the source file, so every start gives the same result. */
export async function seed({ usage, issues }: Store): Promise<{ rows: number; issues: number }> {
  const raw = JSON.parse(await readFile(DATA_FILE, "utf8")) as RawRow[];
  const cleaned = clean(raw);

  await usage.createIndex({ date: 1, service: 1 }, { unique: true });
  await usage.deleteMany({});
  await issues.deleteMany({});
  if (cleaned.rows.length > 0) await usage.insertMany(cleaned.rows);
  if (cleaned.issues.length > 0) await issues.insertMany(cleaned.issues);

  return { rows: cleaned.rows.length, issues: cleaned.issues.length };
}
