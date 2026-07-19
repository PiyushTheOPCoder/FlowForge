import { ApiRouteConfig, StepHandler } from "motia";

/**
 * Lightweight health / keep-alive endpoint.
 * Returns 200 immediately with no DB calls or emitted events, so it is safe
 * to hit on a short interval (e.g. from a cron ping) to stop Render's free
 * web service from spinning down after ~15 minutes of inactivity.
 */
export const config: ApiRouteConfig = {
  name: "HealthCheck",
  type: "api",
  path: "/health",
  method: "GET",
  description: "Health / keep-alive probe (no side effects)",
  emits: [],
};

export const handler: StepHandler<typeof config> = async (_req, ctx) => {
  ctx.logger.info("[health] ping");
  return {
    status: 200,
    body: {
      status: "ok",
      service: process.env.APP_NAME || "Orchestrix",
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  };
};
