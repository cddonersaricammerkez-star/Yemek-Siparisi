import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import path from "path";
import { fileURLToPath } from "url";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

// Production: serve built frontend apps as static files
if (process.env.NODE_ENV === "production") {
  const serverDir = path.dirname(fileURLToPath(import.meta.url));
  const workspaceRoot = path.resolve(serverDir, "..", "..", "..");

  const adminDist = path.join(workspaceRoot, "artifacts", "admin-panel", "dist", "public");
  const courierDist = path.join(workspaceRoot, "artifacts", "courier-panel", "dist", "public");
  const mobileDist = path.join(workspaceRoot, "artifacts", "mobile", "web-export");

  // Admin panel
  app.use("/admin-panel", express.static(adminDist));
  app.get("/admin-panel/*splat", (_req, res) => {
    res.sendFile(path.join(adminDist, "index.html"));
  });

  // Courier panel
  app.use("/courier-panel", express.static(courierDist));
  app.get("/courier-panel/*splat", (_req, res) => {
    res.sendFile(path.join(courierDist, "index.html"));
  });

  // Mobile web app (Expo web export)
  app.use(express.static(mobileDist));
  app.get("/*splat", (_req, res) => {
    res.sendFile(path.join(mobileDist, "index.html"));
  });
}

export default app;
