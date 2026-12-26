type AssetFetcher = { fetch(request: Request): Promise<Response> };
type DurableObjectId = { readonly name?: string };
type DurableObjectStub = { fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> };
type DurableObjectNamespace = { idFromName(name: string): DurableObjectId; get(id: DurableObjectId): DurableObjectStub };
type DurableObjectState = { storage: { get<T>(key: string): Promise<T | undefined>; put<T>(key: string, value: T): Promise<void> } };

type Env = {
  ASSETS: AssetFetcher;
  APPLICATIONS: DurableObjectNamespace;
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_CHAT_ID: string;
  TELEGRAM_WEBHOOK_SECRET: string;
};

type Decision = "pending" | "approved" | "rejected";
type Step = "phone" | "application_id";
type TelegramResponse<T> = { ok: boolean; result?: T; description?: string };
type TelegramMessage = { message_id: number };
type Application = {
  id: string;
  phone: string;
  applicationId?: string;
  phoneDecision: Decision;
  applicationIdDecision: Decision;
  createdAt: string;
};

type TelegramUpdate = {
  callback_query?: {
    id: string;
    data?: string;
    message?: { chat: { id: number | string }; message_id: number };
  };
};

const TELEGRAM_API = "https://api.telegram.org";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

async function webhookToken(env: Env) {
  if (/^[A-Za-z0-9_-]{1,256}$/.test(env.TELEGRAM_WEBHOOK_SECRET)) return env.TELEGRAM_WEBHOOK_SECRET;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(env.TELEGRAM_WEBHOOK_SECRET));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function telegram<T>(env: Env, method: string, body: Record<string, unknown>) {
  const response = await fetch(`${TELEGRAM_API}/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json() as TelegramResponse<T>;
  if (!response.ok || !result.ok) throw new Error(result.description ?? `Telegram ${method} failed`);
  return result.result as T;
}

function statusOf(application: Application) {
  return {
    applicationRef: application.id,
    phoneDecision: application.phoneDecision,
    applicationIdDecision: application.applicationIdDecision,
  };
}

function keyboard(applicationRef: string, step: Step) {
  return {
    inline_keyboard: [[
      { text: "Approve", callback_data: `approved:${step}:${applicationRef}` },
      { text: "Reject", callback_data: `rejected:${step}:${applicationRef}` },
    ]],
  };
}

function applicationStub(env: Env, applicationRef: string) {
  const id = env.APPLICATIONS.idFromName(applicationRef);
  return env.APPLICATIONS.get(id);
}

async function loadApplication(env: Env, applicationRef: string) {
  const response = await applicationStub(env, applicationRef).fetch("https://applications/record");
  if (!response.ok) return undefined;
  return await response.json() as Application;
}

async function saveApplication(env: Env, application: Application) {
  const response = await applicationStub(env, application.id).fetch("https://applications/record", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(application),
  });
  if (!response.ok) throw new Error("Unable to persist application review");
}

async function submitPhone(env: Env, phone: string) {
  const normalizedPhone = phone.trim();
  if (!normalizedPhone) throw new Error("Phone number is required");
  const application: Application = {
    id: crypto.randomUUID(),
    phone: normalizedPhone,
    phoneDecision: "pending",
    applicationIdDecision: "pending",
    createdAt: new Date().toISOString(),
  };
  await saveApplication(env, application);
  await telegram<TelegramMessage>(env, "sendMessage", {
    chat_id: env.TELEGRAM_CHAT_ID,
    text: [
      "ZamLoan review",
      "Step 1 — Phone number",
      `Phone: +260 ${normalizedPhone}`,
      `Application ref: ${application.id}`,
      "Choose an action below.",
    ].join("\n"),
    reply_markup: keyboard(application.id, "phone"),
  });
  return statusOf(application);
}

async function submitApplicationId(env: Env, applicationRef: string, applicationId: string) {
  const application = await loadApplication(env, applicationRef);
  if (!application) throw new Error("Application not found");
  if (!/^\d{4}$/.test(applicationId)) throw new Error("Application ID must be exactly 4 digits");
  application.applicationId = applicationId;
  application.applicationIdDecision = "pending";
  await saveApplication(env, application);
  await telegram<TelegramMessage>(env, "sendMessage", {
    chat_id: env.TELEGRAM_CHAT_ID,
    text: [
      "ZamLoan review",
      "Step 2 — Application ID",
      `Phone: +260 ${application.phone}`,
      `Application ID: ${applicationId}`,
      `Application ref: ${application.id}`,
      "Choose an action below.",
    ].join("\n"),
    reply_markup: keyboard(application.id, "application_id"),
  });
  return statusOf(application);
}

async function handleWebhook(request: Request, env: Env) {
  const expected = await webhookToken(env);
  if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== expected) return json({ error: "Invalid Telegram webhook secret" }, 401);
  const update = await request.json() as TelegramUpdate;
  const callback = update.callback_query;
  if (!callback?.data) return json({ ok: true });
  const [decision, step, applicationRef] = callback.data.split(":");
  const application = applicationRef ? await loadApplication(env, applicationRef) : undefined;
  if (!application || (decision !== "approved" && decision !== "rejected") || (step !== "phone" && step !== "application_id")) {
    await telegram(env, "answerCallbackQuery", { callback_query_id: callback.id, text: "Application not found" });
    return json({ ok: true });
  }
  if (step === "phone") application.phoneDecision = decision;
  else application.applicationIdDecision = decision;
  await saveApplication(env, application);
  await telegram(env, "answerCallbackQuery", { callback_query_id: callback.id, text: `${step === "phone" ? "Phone number" : "Application ID"} ${decision.toUpperCase()}` });
  if (callback.message) {
    await telegram(env, "editMessageReplyMarkup", {
      chat_id: callback.message.chat.id,
      message_id: callback.message.message_id,
      reply_markup: { inline_keyboard: [] },
    });
  }
  return json({ ok: true });
}

export class Applications {
  constructor(private readonly state: DurableObjectState) {}

  async fetch(request: Request) {
    if (request.method === "GET") {
      const application = await this.state.storage.get<Application>("application");
      return application ? json(application) : json({ error: "Application not found" }, 404);
    }
    if (request.method === "PUT") {
      const application = await request.json() as Application;
      await this.state.storage.put("application", application);
      return json({ ok: true });
    }
    return json({ error: "Method not allowed" }, 405);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/health" && request.method === "GET") return json({ status: "ok" });
      if (url.pathname === "/api/telegram/webhook" && request.method === "POST") return handleWebhook(request, env);
      if (url.pathname === "/api/telegram/register-webhook" && request.method === "POST") {
        if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== await webhookToken(env)) return json({ error: "Invalid Telegram webhook secret" }, 401);
        const body = await request.json() as { url?: string };
        if (!body.url?.startsWith("https://")) return json({ error: "Webhook URL must use HTTPS" }, 400);
        const result = await telegram(env, "setWebhook", { url: body.url, secret_token: await webhookToken(env), allowed_updates: ["callback_query"] });
        return json({ ok: true, result });
      }
      if (url.pathname === "/api/applications/phone" && request.method === "POST") {
        const body = await request.json() as { phone?: string };
        return json(await submitPhone(env, body.phone ?? ""), 201);
      }
      const applicationIdMatch = url.pathname.match(/^\/api\/applications\/([^/]+)\/application-id$/);
      if (applicationIdMatch && request.method === "POST") {
        const body = await request.json() as { applicationId?: string };
        return json(await submitApplicationId(env, applicationIdMatch[1], body.applicationId ?? ""), 201);
      }
      const applicationMatch = url.pathname.match(/^\/api\/applications\/([^/]+)$/);
      if (applicationMatch && request.method === "GET") {
        const application = await loadApplication(env, applicationMatch[1]);
        return application ? json(statusOf(application)) : json({ error: "Application not found" }, 404);
      }
      return env.ASSETS.fetch(request);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "Request failed" }, 400);
    }
  },
};
