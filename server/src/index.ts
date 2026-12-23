import { User } from "./user.js";
import { once } from "node:events";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { configSchema } from "./config.js";
import { connectDatabase } from "./database.js";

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
  await User.init();
  const server = createApp(CLIENT_ORIGIN, config.data.JWT_SECRET).listen(
    PORT,
    "127.0.0.1",
  );
  await once(server, "listening");
  console.log(`Listening on http://127.0.0.1:${PORT}`);

  function shutdown() {
    if (!server.listening) return;
    const deadline = setTimeout(() => server.closeAllConnections(), 10000);
    deadline.unref();
    server.close(async () => {
      clearTimeout(deadline);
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
