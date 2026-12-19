import { Router, type Request } from "express";
import type { Store } from "./db.ts";
import { compare, findAlerts, previousPeriod, WORSE_RATIO, type Period } from "./metrics.ts";
import { addDays, isDate } from "./stats.ts";
import type { UsageRow } from "./types.ts";

/** An error caused by the request, reported as 400 with its message. */
export class BadRequest extends Error {}

const DEFAULT_DAYS = 7;
const withoutId = { projection: { _id: 0 } } as const;

interface Bounds extends Period {
  services: string[];
}

export function apiRoutes(store: Store): Router {
  const router = Router();

  async function bounds(): Promise<Bounds> {
    const [first, last, services] = await Promise.all([
      store.usage.findOne({}, { sort: { date: 1 } }),
      store.usage.findOne({}, { sort: { date: -1 } }),
      store.usage.distinct("service"),
    ]);
    if (!first || !last) throw new Error("No usage data is loaded.");
    return { from: first.date, to: last.date, services: services.sort() };
  }

  function readFilters(query: Request["query"], data: Bounds): Period & { service: string | null } {
    const to = query.to ?? data.to;
    if (!isDate(to)) throw new BadRequest("'to' must be a date like 2026-10-30.");
    const weekBefore = addDays(to, 1 - DEFAULT_DAYS);
    const from = query.from ?? (weekBefore < data.from ? data.from : weekBefore);
    if (!isDate(from)) throw new BadRequest("'from' must be a date like 2026-10-24.");
    if (from > to) throw new BadRequest("'from' must not be after 'to'.");
    if (from < data.from || to > data.to) {
      throw new BadRequest(`Dates must be between ${data.from} and ${data.to}.`);
    }
    const service = query.service ?? null;
    if (service !== null && (typeof service !== "string" || !data.services.includes(service))) {
      throw new BadRequest(`Unknown service. Use one of: ${data.services.join(", ")}.`);
    }
    return { from, to, service };
  }

  const load = (period: Period, service: string | null): Promise<UsageRow[]> =>
    store.usage
      .find(
        { date: { $gte: period.from, $lte: period.to }, ...(service ? { service } : {}) },
        { ...withoutId, sort: { date: 1, service: 1 } },
      )
      .toArray();

  router.get("/health", async (_req, res) => {
    await store.db.command({ ping: 1 });
    res.json({ status: "ok", database: "ok" });
  });

  router.get("/overview", async (req, res) => {
    const data = await bounds();
    const { service, ...period } = readFilters(req.query, data);
    const previous = previousPeriod(period);
    const rows = await load({ from: previous.from, to: period.to }, service);
    res.json({
      data,
      period,
      previous: previous.from < data.from ? null : previous,
      service,
      total: compare(rows, period, data.from),
      services: [...Map.groupBy(rows, (row) => row.service)].map(([name, own]) => ({
        service: name,
        region: own[0]!.region,
        ...compare(own, period, data.from),
      })),
    });
  });

  router.get("/alerts", async (_req, res) => {
    const data = await bounds();
    const rows = await load(data, null);
    res.json({
      worseRatio: WORSE_RATIO,
      serviceCount: data.services.length,
      alerts: findAlerts(rows, data.to),
    });
  });

  router.get("/usage", async (req, res) => {
    const { service, ...period } = readFilters(req.query, await bounds());
    res.json(await load(period, service));
  });

  router.get("/data-issues", async (_req, res) => {
    res.json(await store.issues.find({}, { ...withoutId, sort: { date: 1 } }).toArray());
  });

  router.use((_req, res) => {
    res.status(404).json({ error: "No such endpoint." });
  });

  return router;
}
