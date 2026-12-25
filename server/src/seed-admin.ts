import mongoose from "mongoose";
import { configSchema } from "./config.js";
import { connectDatabase } from "./database.js";
import { createUser, registration } from "./features/auth/auth.service.js";
import { User } from "./features/auth/user.js";

async function seed() {
  const uri = configSchema.shape.MONGODB_URI.parse(process.env.MONGODB_URI);
  const input = registration.parse({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    name: process.env.ADMIN_NAME,
  });
  if (input.password.length < 16) throw new Error("Admin password too short");
  await connectDatabase(uri);
  await User.init();
  // Insert only. An existing fan must never inherit admin access.
  await createUser(input, "admin");
  console.log("Admin created.");
}

seed()
  .catch(() => {
    console.error(
      "Admin creation failed. Check configuration, database and email uniqueness.",
    );
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
