import "dotenv/config";
import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { AuthError } from "./lib/auth";
import { profiles } from "./routes/profiles";
import { keys } from "./routes/keys";
import { keyPackages } from "./routes/key-packages";
import { matchers } from "./routes/matchers";
import { events } from "./routes/events";

const app = new Elysia()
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
  .get("/", () => ({ status: "ok" }))
  .listen(3000);

console.log(
  `Vonare server running at http://${app.server?.hostname}:${app.server?.port}`
);
