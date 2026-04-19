import express, { type Express, type Request, type Response } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import path from "path";
import fs from "fs";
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
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

app.use("/api", router);

// Production: serve built frontend apps as static files
if (process.env.NODE_ENV === "production") {
  const serverDir = path.dirname(fileURLToPath(import.meta.url));
  const workspaceRoot = path.resolve(serverDir, "..", "..", "..");

  const adminDist = path.join(workspaceRoot, "artifacts", "admin-panel", "dist", "public");
  const courierDist = path.join(workspaceRoot, "artifacts", "courier-panel", "dist", "public");
  const garsonDist = path.join(workspaceRoot, "artifacts", "garson-panel", "dist", "public");
  const administratorDist = path.join(workspaceRoot, "artifacts", "administrator-panel", "dist", "public");
  const siparisDist = path.join(workspaceRoot, "artifacts", "mockup-sandbox", "dist");

  function spaFallback(distDir: string) {
    return (_req: Request, res: Response) => {
      const file = path.join(distDir, "index.html");
      if (!fs.existsSync(file)) {
        res.status(404).send("Uygulama henüz yüklenmedi.");
        return;
      }
      res.sendFile(file);
    };
  }

  // Admin panel
  app.use("/admin-panel", express.static(adminDist));
  app.get("/admin-panel/*splat", spaFallback(adminDist));

  // Courier panel
  app.use("/courier-panel", express.static(courierDist));
  app.get("/courier-panel/*splat", spaFallback(courierDist));

  // Garson panel
  app.use("/garson-panel", express.static(garsonDist));
  app.get("/garson-panel/*splat", spaFallback(garsonDist));

  // Administrator panel
  app.use("/administrator-panel", express.static(administratorDist));
  app.get("/administrator-panel/*splat", spaFallback(administratorDist));

  // Sipariş (müşteri) app — QR menü dahil
  app.use("/siparis", express.static(siparisDist));
  app.get("/siparis", spaFallback(siparisDist));
  app.get("/siparis/*splat", spaFallback(siparisDist));
}

export default app;
