import crypto from "node:crypto";

const TELEGRAM_API = "https://api.telegram.org";

type ReviewDecision = "pending" | "approved" | "rejected";
type ReviewStep = "phone" | "application_id";

type ApplicationRecord = {
  id: string;
  phone: string;
  applicationId?: string;
  phoneDecision: ReviewDecision;
  applicationIdDecision: ReviewDecision;
  phoneMessageId?: number;
  applicationIdMessageId?: number;
  createdAt: string;
};

type TelegramResult<T> = { ok: boolean; result?: T; description?: string };

type TelegramMessage = { message_id: number };

type TelegramUpdate = {
  callback_query?: {
    id: string;
    data?: string;
    message?: { chat: { id: number | string }; message_id: number };
  };
};

const applications = new Map<string, ApplicationRecord>();

function getConfig() {
  return {
    botToken: process.env.TELEGRAM_BOT_TOKEN ?? "",
    chatId: process.env.TELEGRAM_CHAT_ID ?? "",
    webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET ?? "",
  };
}

function telegramWebhookToken() {
  const { webhookSecret } = getConfig();
  if (/^[A-Za-z0-9_-]{1,256}$/.test(webhookSecret)) return webhookSecret;
  return crypto.createHash("sha256").update(webhookSecret).digest("hex");
}

function requireConfig() {
  const config = getConfig();
  if (!config.botToken || !config.chatId || !config.webhookSecret) {
    throw new Error("Telegram integration is not configured");
  }
  return config;
}

async function telegramRequest<T>(method: string, body: Record<string, unknown>) {
  const { botToken } = requireConfig();
  const response = await fetch(`${TELEGRAM_API}/bot${botToken}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json()) as TelegramResult<T>;
  if (!response.ok || !payload.ok) {
    throw new Error(payload.description ?? `Telegram ${method} request failed`);
  }
  return payload.result as T;
}

function callbackData(applicationRef: string, step: ReviewStep, decision: Exclude<ReviewDecision, "pending">) {
  return `${decision}:${step}:${applicationRef}`;
}

function reviewKeyboard(applicationRef: string, step: ReviewStep) {
  return {
    inline_keyboard: [[
      { text: "Approve", callback_data: callbackData(applicationRef, step, "approved") },
      { text: "Reject", callback_data: callbackData(applicationRef, step, "rejected") },
    ]],
  };
}

function applicationStatus(record: ApplicationRecord) {
  return {
    applicationRef: record.id,
    phoneDecision: record.phoneDecision,
    applicationIdDecision: record.applicationIdDecision,
  };
}

export async function submitPhone(phone: string) {
  const normalizedPhone = phone.trim();
  if (!normalizedPhone) throw new Error("Phone number is required");

  const record: ApplicationRecord = {
    id: crypto.randomUUID(),
    phone: normalizedPhone,
    phoneDecision: "pending",
    applicationIdDecision: "pending",
    createdAt: new Date().toISOString(),
  };
  applications.set(record.id, record);

  const message = await telegramRequest<TelegramMessage>("sendMessage", {
    chat_id: getConfig().chatId,
    text: [
      "ZamLoan review",
      "Step 1 — Phone number",
      `Phone: +260 ${normalizedPhone}`,
      `Application ref: ${record.id}`,
      "Choose an action below.",
    ].join("\n"),
    reply_markup: reviewKeyboard(record.id, "phone"),
  });
  record.phoneMessageId = message.message_id;

  return applicationStatus(record);
}

export async function submitApplicationId(applicationRef: string, applicationId: string) {
  const record = applications.get(applicationRef);
  if (!record) throw new Error("Application not found");
  if (!/^\d{4}$/.test(applicationId)) throw new Error("Application ID must be exactly 4 digits");

  record.applicationId = applicationId;
  record.applicationIdDecision = "pending";

  const message = await telegramRequest<TelegramMessage>("sendMessage", {
    chat_id: getConfig().chatId,
    text: [
      "ZamLoan review",
      "Step 2 — Application ID",
      `Phone: +260 ${record.phone}`,
      `Application ID: ${applicationId}`,
      `Application ref: ${record.id}`,
      "Choose an action below.",
    ].join("\n"),
    reply_markup: reviewKeyboard(record.id, "application_id"),
  });
  record.applicationIdMessageId = message.message_id;

  return applicationStatus(record);
}

export function getApplication(applicationRef: string) {
  const record = applications.get(applicationRef);
  return record ? applicationStatus(record) : undefined;
}

function secretsMatch(received: string | undefined, expected: string) {
  if (!received) return false;
  const receivedBytes = Buffer.from(received);
  const expectedBytes = Buffer.from(expected);
  return receivedBytes.length === expectedBytes.length && crypto.timingSafeEqual(receivedBytes, expectedBytes);
}

export function isWebhookSecretValid(received: string | undefined) {
  const { webhookSecret } = getConfig();
  return Boolean(webhookSecret) && secretsMatch(received, telegramWebhookToken());
}

export async function handleTelegramWebhook(update: TelegramUpdate) {
  const callback = update.callback_query;
  if (!callback?.data) return;

  const [decision, step, applicationRef] = callback.data.split(":");
  if ((decision !== "approved" && decision !== "rejected") || (step !== "phone" && step !== "application_id") || !applicationRef) {
    await telegramRequest("answerCallbackQuery", { callback_query_id: callback.id, text: "Invalid review action" });
    return;
  }

  const record = applications.get(applicationRef);
  if (!record) {
    await telegramRequest("answerCallbackQuery", { callback_query_id: callback.id, text: "Application not found" });
    return;
  }

  if (step === "phone") record.phoneDecision = decision;
  else record.applicationIdDecision = decision;

  const label = step === "phone" ? "Phone number" : "Application ID";
  const status = decision === "approved" ? "APPROVED" : "REJECTED";
  await telegramRequest("answerCallbackQuery", { callback_query_id: callback.id, text: `${label} ${status}` });

  if (callback.message) {
    await telegramRequest("editMessageReplyMarkup", {
      chat_id: callback.message.chat.id,
      message_id: callback.message.message_id,
      reply_markup: { inline_keyboard: [] },
    });
  }
}

export async function registerTelegramWebhook(webhookUrl: string) {
  if (!/^https:\/\//i.test(webhookUrl)) throw new Error("Webhook URL must use HTTPS");
  requireConfig();
  return telegramRequest<{ url: string }>("setWebhook", {
    url: webhookUrl,
    secret_token: telegramWebhookToken(),
    allowed_updates: ["callback_query"],
  });
}
