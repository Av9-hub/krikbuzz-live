import mongoose from "mongoose";

export async function connectDatabase(uri: string) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    const db = mongoose.connection.db!;
    const hello = await db.command({ hello: 1 });
    if (!hello.setName || !hello.isWritablePrimary) {
      throw new Error("MongoDB requires a writable replica set.");
    }

    // A real operation forces MongoDB to start the transaction. An empty callback would not.
    await mongoose.connection.transaction(async (session) => {
      await db
        .collection("transaction_probe")
        .findOne({}, { session, projection: { _id: 1 } });
    });
  } catch (error) {
    await mongoose.disconnect();
    throw error;
  }
}

export async function databaseReady() {
  const { db, readyState } = mongoose.connection;
  if (!db || readyState !== 1) return false;
  try {
    await db.command({ ping: 1 }, { timeoutMS: 1500 });
    return true;
  } catch {
    return false;
  }
}
