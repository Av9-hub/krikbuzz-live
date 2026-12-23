import request from "supertest";
import { test } from "vitest";
import { app } from "./app.js";

test("Express returns 404 for an unknown route", async () => {
  await request(app).get("/unknown-workspace-route").expect(404);
});
