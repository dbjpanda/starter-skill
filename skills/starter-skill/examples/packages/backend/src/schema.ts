import { defineSchema } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { taskTable } from "./features/tasks/schema";

export default defineSchema({
  ...authTables, // users, authSessions, authAccounts, etc.
  tasks: taskTable,
});
