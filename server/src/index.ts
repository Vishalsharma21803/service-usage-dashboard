import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express, { type ErrorRequestHandler } from "express";
import { connect, seed } from "./db.ts";
import { apiRoutes, BadRequest } from "./routes.ts";

const PORT = Number(process.env.PORT ?? 3000);
const WEB_DIST = fileURLToPath(new URL("../../web/dist", import.meta.url));

const onError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof BadRequest) {
    res.status(400).json({ error: error.message });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Something went wrong on the server. Check its log." });
};

const store = await connect();
const loaded = await seed(store);
console.log(`Loaded ${loaded.rows} rows and noted ${loaded.issues} data issues.`);

const app = express();
app.disable("x-powered-by");
app.use("/api", apiRoutes(store));
// In development Vite serves the page, so the build may not exist.
if (existsSync(WEB_DIST)) app.use(express.static(WEB_DIST));
app.use(onError);

app.listen(PORT, () => console.log(`Dashboard ready at http://localhost:${PORT}`));
