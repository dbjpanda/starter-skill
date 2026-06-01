import { defineApp } from "convex/server";
// Install each with: cd packages/backend && bun add @convex-dev/<name>, then re-run convex dev.
import rateLimiter from "@convex-dev/rate-limiter/convex.config";
import actionRetrier from "@convex-dev/action-retrier/convex.config";
import workpool from "@convex-dev/workpool/convex.config";
// Only if the mobile app is in scope:
// import pushNotifications from "@convex-dev/expo-push-notifications/convex.config.js";

const app = defineApp();
app.use(rateLimiter);
app.use(actionRetrier);
app.use(workpool, { name: "syncPool" }); // named instance — reference by this name
// app.use(pushNotifications);

export default app;
