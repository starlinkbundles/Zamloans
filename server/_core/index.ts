import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { getApplication, handleTelegramWebhook, isWebhookSecretValid, registerTelegramWebhook, submitApplicationId, submitPhone } from "../telegram";
import { serveStatic, setupVite } from "./vite";

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  app.post("/api/applications/phone", async (req, res) => {
    try {
      const result = await submitPhone(String(req.body?.phone ?? ""));
      res.status(201).json(result);
    } catch (error) {
      console.error("[Telegram] Phone review submission failed:", error instanceof Error ? error.message : "unknown error");
      res.status(400).json({ error: "Unable to submit phone number for review" });
    }
  });
  app.post("/api/applications/:applicationRef/application-id", async (req, res) => {
    try {
      const result = await submitApplicationId(req.params.applicationRef, String(req.body?.applicationId ?? ""));
      res.status(201).json(result);
    } catch (error) {
      console.error("[Telegram] Application ID review submission failed:", error instanceof Error ? error.message : "unknown error");
      res.status(400).json({ error: "Unable to submit application ID for review" });
    }
  });
  app.get("/api/applications/:applicationRef", (req, res) => {
    const result = getApplication(req.params.applicationRef);
    if (!result) return res.status(404).json({ error: "Application not found" });
    return res.json(result);
  });
  app.post("/api/telegram/webhook", async (req, res) => {
    if (!isWebhookSecretValid(req.header("X-Telegram-Bot-Api-Secret-Token"))) {
      return res.status(401).json({ error: "Invalid Telegram webhook secret" });
    }
    try {
      await handleTelegramWebhook(req.body);
      return res.json({ ok: true });
    } catch (error) {
      console.error("[Telegram] Webhook callback failed:", error instanceof Error ? error.message : "unknown error");
      return res.status(500).json({ error: "Unable to process Telegram callback" });
    }
  });
  app.post("/api/telegram/register-webhook", async (req, res) => {
    const localRequest = req.ip === "127.0.0.1" || req.ip === "::1" || req.ip === "::ffff:127.0.0.1";
    if (!localRequest && !isWebhookSecretValid(req.header("X-Telegram-Bot-Api-Secret-Token"))) {
      return res.status(401).json({ error: "Invalid webhook registration secret" });
    }
    try {
      const result = await registerTelegramWebhook(String(req.body?.url ?? ""));
      return res.json({ ok: true, result });
    } catch (error) {
      console.error("[Telegram] Webhook registration failed:", error instanceof Error ? error.message : "unknown error");
      return res.status(400).json({ error: "Unable to register Telegram webhook" });
    }
  });
  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => { console.error("Server failed:", error.message); process.exit(1); });
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
}

startServer().catch(error => { console.error(error); process.exit(1); });
