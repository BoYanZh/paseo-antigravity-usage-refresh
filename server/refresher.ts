import { execCommand } from "@getpaseo/plugin/server";
import { z } from "zod";

const REFRESH_INTERVAL_MS = 60 * 60 * 1000;
const CHECK_TICK_MS = 10 * 60 * 1000;
const STARTUP_DELAY_MS = 15 * 1000;
const LIST_TIMEOUT_MS = 15_000;
const REFRESH_TIMEOUT_MS = 30_000;

const usageReportSummarySchema = z.array(
  z.object({
    id: z.string().min(1),
    sourceId: z.string(),
    fetchedAt: z.string().optional(),
    successfulAt: z.string().optional(),
    report: z
      .object({
        status: z.string(),
      })
      .passthrough(),
  }),
);

type UsageReportSummary = z.infer<typeof usageReportSummarySchema>[number];

function isRefreshDue(entry: UsageReportSummary, nowMs: number): boolean {
  if (entry.report.status === "not_fetched") return true;
  const timestamp = entry.successfulAt ?? entry.fetchedAt;
  if (!timestamp) return true;
  const parsed = Date.parse(timestamp);
  if (!Number.isFinite(parsed)) return true;
  return nowMs - parsed >= REFRESH_INTERVAL_MS;
}

export function startAntigravityUsageRefresher(): () => void {
  const controller = new AbortController();
  let running = false;

  const tick = async (reason: "startup" | "interval"): Promise<void> => {
    if (controller.signal.aborted || running) return;
    running = true;
    try {
      const { stdout } = await execCommand("paseo", ["usage", "--json"], {
        timeout: LIST_TIMEOUT_MS,
        maxBuffer: 2 * 1024 * 1024,
        signal: controller.signal,
      });
      const reports = usageReportSummarySchema.parse(JSON.parse(stdout));
      const targets = reports.filter((entry) => entry.sourceId === "antigravity");
      if (targets.length === 0) return;

      const nowMs = Date.now();
      for (const target of targets) {
        if (controller.signal.aborted) return;
        if (!isRefreshDue(target, nowMs)) {
          if (reason === "startup") {
            console.log(
              `[antigravity-usage-refresh] ${target.id} is still fresh; next refresh after 60m`,
            );
          }
          continue;
        }
        try {
          await execCommand("paseo", ["usage", "inspect", target.id, "--refresh", "--json"], {
            timeout: REFRESH_TIMEOUT_MS,
            maxBuffer: 2 * 1024 * 1024,
            signal: controller.signal,
          });
          console.log(`[antigravity-usage-refresh] refreshed ${target.id}`);
        } catch (error) {
          if (controller.signal.aborted) return;
          const message = error instanceof Error ? error.message : String(error);
          console.error(`[antigravity-usage-refresh] failed to refresh ${target.id}: ${message}`);
        }
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[antigravity-usage-refresh] failed to read usage reports: ${message}`);
    } finally {
      running = false;
    }
  };

  const startupTimer = setTimeout(() => {
    void tick("startup");
  }, STARTUP_DELAY_MS);
  const intervalTimer = setInterval(() => {
    void tick("interval");
  }, CHECK_TICK_MS);

  return () => {
    controller.abort();
    clearTimeout(startupTimer);
    clearInterval(intervalTimer);
  };
}
