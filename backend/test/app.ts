import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { AuthError } from "../src/lib/auth";
import { profiles } from "../src/routes/profiles";
import { keys } from "../src/routes/keys";
import { keyPackages } from "../src/routes/key-packages";
import { matchers } from "../src/routes/matchers";
import { events } from "../src/routes/events";

export function createApp() {
  return new Elysia()
    .use(cors())
    .onError(({ error, set }) => {
      if (error instanceof AuthError) {
        set.status = 401;
        return { error: error.message, code: "INVALID_SIGNATURE" };
      }
    })
    .group("/v1", (app) =>
      app
        .use(profiles)
        .use(keys)
        .use(keyPackages)
        .use(matchers)
        .use(events)
    )
    .get("/", () => ({ status: "ok" }));
}
