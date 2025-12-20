import { createProxyMiddleware } from "http-proxy-middleware";
import { log } from "./utils/logger.js";

export function routes(app, env) {
  /**
   * ORDER SERVICE ROUTES
   * Everything under /orders/* goes to order-service
   */
  app.use(
    "/orders",
    createProxyMiddleware({
      target: env.ORDER_URL,
      changeOrigin: true,
      pathRewrite: { "^/orders": "" },
      onProxyReq: () => log("Forward -> Order Service")
    })
  );

  /**
   * STOCK SERVICE ROUTES
   */
  app.use(
    "/stock",
    createProxyMiddleware({
      target: env.STOCK_URL,
      changeOrigin: true,
      pathRewrite: { "^/stock": "" },
      onProxyReq: () => log("Forward -> Stock Service")
    })
  );

  /**
   * Health Check
   */
  app.get("/", (req, res) => {
    res.json({
      status: "ok",
      services: ["order-service", "stock-service"],
      gateway: true
    });
  });
}
