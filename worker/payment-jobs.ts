interface JobEnv {
  API_BASE_URL: string;
  PAYMENT_JOB_SECRET?: string;
}
const endpoint = "/api/internal/payments/maintain";

// Only a scheduled event invokes this. No browser request can execute a job or
// obtain the signing key. MongoDB and financial-provider idempotency own state.
export async function runPaymentJobs(
  event: Pick<ScheduledController, "scheduledTime">,
  env: JobEnv,
) {
  if (!env.PAYMENT_JOB_SECRET || !/^[a-f\d]{64}$/i.test(env.PAYMENT_JOB_SECRET))
    throw new Error("Payment job authentication is not configured.");
  const base = new URL(env.API_BASE_URL);
  if (base.origin !== "https://api.joinfoundry.xyz")
    throw new Error("Unexpected payment job origin.");
  const scheduledAt = Math.floor(event.scheduledTime / 900000) * 900000;
  const body = JSON.stringify({ version: 1, scheduledAt });
  const bytes = Uint8Array.from(env.PAYMENT_JOB_SECRET.match(/../g)!, (h) =>
    parseInt(h, 16),
  );
  const key = await crypto.subtle.importKey(
    "raw",
    bytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  // Network waiting does not consume the Free plan's 10 ms CPU allowance.
  // All origin I/O/retries finish inside the 15-minute Cron wall-time limit.
  const deadline = Date.now() + 8 * 60000;
  for (let attempt = 0; attempt < 4 && Date.now() < deadline; attempt++) {
    const sent = String(Date.now());
    const signature = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(`POST\n${endpoint}\n${sent}\n${body}`),
    );
    const hex = Array.from(new Uint8Array(signature), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    let wait = 15000 * (attempt + 1);
    try {
      const response = await fetch(base.origin + endpoint, {
        method: "POST",
        redirect: "manual",
        body,
        headers: {
          "Content-Type": "application/json",
          "X-Foundry-Job-Time": sent,
          "X-Foundry-Job-Signature": hex,
        },
        signal: AbortSignal.timeout(Math.min(120000, deadline - Date.now())),
      });
      if (
        response.ok &&
        response.headers.get("content-type")?.includes("application/json")
      ) {
        const result = (await response.json()) as Record<string, unknown>;
        if (
          result.protocol === "foundry-payments-maintenance-v1" &&
          result.id === String(scheduledAt) &&
          result.status === "completed"
        ) {
          console.log(
            JSON.stringify({
              event: "payments.scheduled-completed",
              id: String(scheduledAt),
            }),
          );
          return;
        }
      }
      if ((response.status >= 300 && response.status < 400) || [401, 403, 400, 404].includes(response.status))
        throw new JobConfigurationError();
      const retryAfter = response.headers.get("retry-after");
      if (retryAfter && /^\d+$/.test(retryAfter))
        wait = Math.max(wait, Math.min(60000, Number(retryAfter) * 1000));
      await response.body?.cancel();
    } catch (error) {
      if (error instanceof JobConfigurationError) throw error;
    }
    if (attempt < 3)
      await new Promise((resolve) =>
        setTimeout(
          resolve,
          Math.min(
            wait + Math.random() * 1000,
            Math.max(0, deadline - Date.now()),
          ),
        ),
      );
  }
  throw new Error(
    "Payment jobs did not confirm completion; durable work remains queued.",
  );
}
class JobConfigurationError extends Error {
  constructor() {
    super("Payment job endpoint rejected its configuration.");
  }
}
