import { AuthSession, SpentToken } from "./features/auth/sessions.js";
import { User } from "./features/auth/user.js";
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
  await Promise.all([User.init(), AuthSession.init(), SpentToken.init()]);
  await initializeDemo();
  const simulator = createSimulator();
  const server = createApp(
    CLIENT_ORIGIN,
    config.data.JWT_SECRET,
    simulator,
  ).listen(PORT, "127.0.0.1");
  await once(server, "listening");
  const stop = simulator.start();
  console.log(`Listening on http://127.0.0.1:${PORT}`);

  function shutdown() {
    if (!server.listening) return;
    stop();
    const deadline = setTimeout(() => server.closeAllConnections(), 10000);
    deadline.unref();
    server.close(async () => {
      clearTimeout(deadline);
      await simulator.drain();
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
