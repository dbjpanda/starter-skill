import { defineTable } from "convex/server";
import { v } from "convex/values";

// Every user-owned table carries userId + indexes by it. This is the ownership
// backbone that makes per-user queries cheap and auth checks trivial.
export const taskTable = defineTable({
  userId: v.id("users"),
  title: v.string(),
  status: v.union(v.literal("todo"), v.literal("doing"), v.literal("done")),
})
  .index("by_user", ["userId"])
  .index("by_user_status", ["userId", "status"]);
