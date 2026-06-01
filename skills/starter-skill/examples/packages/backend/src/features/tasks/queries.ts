import { query } from "../../_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

const statusValidator = v.union(v.literal("todo"), v.literal("doing"), v.literal("done"));

export const list = query({
  args: { status: v.optional(statusValidator) },
  handler: async (ctx, { status }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return []; // logged-out → empty, so the UI can render a signed-out state

    const q = status
      ? ctx.db
          .query("tasks")
          .withIndex("by_user_status", (i) => i.eq("userId", userId).eq("status", status))
      : ctx.db.query("tasks").withIndex("by_user", (i) => i.eq("userId", userId));

    return q.order("desc").collect(); // query through an index, never .filter() on a big table
  },
});
