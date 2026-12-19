# Morning check

A one-page dashboard for an operations lead who has ten minutes each morning and eight services to look after. It reads thirty days of usage data and answers one question first: **what needs attention today?**

## Run it

You need Docker with Compose.

```bash
docker compose up --build
```

Open <http://localhost:3000>. If that port is taken, use `PORT=8080 docker compose up --build`.

## What the data says

`search` has been getting worse since 21 October. Comparing the last 7 days with the 7 before:

| | Before | Now |
|---|---|---|
| Error rate | 0.84% | 2.70% |
| Typical p95 latency | 264 ms | 1,102 ms |

It caused 67% of all failed requests. Its traffic and cost barely moved, so extra load does not explain it. The other seven services are steady.

## What is on the page

- **An alert** naming any service that is getting worse, and since when. It ignores the filters, so they cannot hide a problem.
- **Three numbers:** failed requests, total requests and cost. Each is compared with the period before when that is fair (see below). Requests sit next to failures to show whether load explains them.
- **Filters** for service and dates. They live in the address bar, so a view can be shared. The service list collapses to a narrow rail.
- **Charts** of error rate and p95 latency. They include the period before the chosen dates, so a change is visible.
- **A table** of services, worst first, with a search by name, region or status. Choose a service to see its daily figures.
- **Data notes** listing every fix made to the source file, and a footer saying how "getting worse" is decided.
- **Light and dark themes.** The page follows the system until you choose one.

## Problems in the data

The source file is kept as it arrived, in `data/service-usage.json`. It has 241 rows. Cleaning leaves 240: eight services for thirty days.

| Date | Problem | What I did |
|---|---|---|
| 12 Oct | `payments-api` appears twice with identical values | Counted it once |
| 19 Oct | A second row, spelled `Payments-API`, has different values | Counted it as `web-gateway` |
| 9 Oct | `search` has a cost of -130.28 | Treated the cost as not recorded |
| 5 and 15 Oct | p95 is missing for `media-resize` and `auth-api` | Left a gap, not a zero |

The 19 October row is the one to watch. It looks like a capital-letter typo, but `payments-api` already has a row that day and `web-gateway` has none. Its 588,035 requests, 46 ms p95 and cost all match a normal `web-gateway` day. Fixing only the capitals would have shown payments traffic jumping six times over. This is a best reading, not a certainty, and the page says so.

## Choices worth knowing

- **"Getting worse"** means the error rate or typical p95 is at least 1.3 times the 7 days before. Replayed for each day from 14 to 30 October, the rule flags `search` from the 23rd and nothing else. The highest any other service reached was 1.21.
- **Whole weeks only.** Weekends are about 40% quieter, so totals are compared only when both periods cover whole weeks. Rates are always compared.
- **Error rate** is total errors divided by total requests. Averaging daily rates would give quiet days too much weight.
- **Typical p95** is the median of the daily values. True percentiles cannot be combined from daily ones, so the page shows no overall p95.
- **"Latest"** means the last day in the data, not today's date.

## How it fits together

```
data/service-usage.json  ->  clean  ->  MongoDB  ->  Express API  ->  React page
```

| File | Job |
|---|---|
| `server/src/clean.ts` | Fixes the raw rows and records why |
| `server/src/metrics.ts` | Totals, comparisons and the alert rule |
| `server/src/db.ts` | Connects to MongoDB and reloads it from the file at each start |
| `server/src/routes.ts` | The API |
| `web/src/App.tsx` | The page |

| Endpoint | Returns |
|---|---|
| `GET /api/overview?from&to&service` | Totals for a period, compared with the one before |
| `GET /api/alerts` | Services getting worse in the latest 7 days |
| `GET /api/usage?from&to&service` | Daily rows |
| `GET /api/data-issues` | What was fixed in the source data |
| `GET /api/health` | Whether the API and database are up |

## Working on it

Needs Node 24 or later.

```bash
npm install
docker run --rm -p 27017:27017 mongo:8   # in its own terminal
npm run dev:server                       # in its own terminal
npm run dev:web                          # opens on http://localhost:5173
npm run typecheck
npm test
```

## What is missing, and what I would change

`npm test` covers the data cleaning and the alert rule, the two places where a mistake would mislead someone. The API routes and the page have no automated tests. I checked those by comparing the API with a separate calculation from the raw file, and by working through the page in a browser.

The one thing I would change is the alert rule. A single 1.3 threshold suits thirty days of calm data, but it should be set per service: a small rise matters more on payments than on thumbnails.
