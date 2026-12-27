import { AuthSession, SpentToken } from "./features/auth/sessions.js";
import { ChatMessage } from "./features/chat/chat.js";
import { cloudflareModerator } from "./features/chat/moderation.js";
import { matchAI } from "./features/ai/cloudflare.js";
import { startCommentary } from "./features/ai/worker.js";
import { User } from "./features/auth/user.js";
import { createMatchHub } from "./features/matches/match-hub.js";
import { once } from "node:events";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { configSchema } from "./config.js";
import { connectDatabase } from "./database.js";
import {
  createSimulator,
  initializeDemo,
} from "./features/matches/simulator.js";

async function start() {
  const config = configSchema.safeParse(process.env);
  if (!config.success) {
    const fields = config.error.issues.map((issue) => issue.path.join("."));
    console.error("Invalid environment variables:", fields.join(", "));
    process.exitCode = 1;
    return;
  }

  const { PORT, CLIENT_ORIGIN, MONGODB_URI } = config.data;
  await connectDatabase(MONGODB_URI);
  await Promise.all([
    ChatMessage.init(),
    User.init(),
    AuthSession.init(),
    SpentToken.init(),
  ]);
  await initializeDemo();
  const hub = createMatchHub();
  const simulator = createSimulator(undefined, hub.publish);
  const generate = matchAI(config.data);
  const server = createApp(
    CLIENT_ORIGIN,
    config.data.JWT_SECRET,
    simulator,
    {
      moderate: cloudflareModerator(config.data),
      publish: hub.publishChat,
    },
    generate,
    config.data.TRUST_LOCAL_PROXY === "true",
  ).listen(PORT, "127.0.0.1");
  server.on("upgrade", hub.upgrade);
  await once(server, "listening");
  const stop = simulator.start();
  const stopCommentary = startCommentary(generate, hub.publishCommentary);
  console.log(`Listening on http://127.0.0.1:${PORT}`);

  function shutdown() {
    if (!server.listening) return;
    stop();
    const workerStopped = stopCommentary();
    const socketsClosed = hub.close();
    const deadline = setTimeout(() => server.closeAllConnections(), 10000);
    deadline.unref();
    server.close(async () => {
      clearTimeout(deadline);
      await Promise.all([simulator.drain(), socketsClosed, workerStopped]);
      await mongoose.disconnect().catch(() => {
        console.error("Database shutdown failed.");
        process.exitCode = 1;
      });
    });
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch(async () => {
  console.error(
    "Startup failed. Check MongoDB connectivity, replica set transactions and PORT.",
  );
  process.exitCode = 1;
  await mongoose.disconnect();
});
