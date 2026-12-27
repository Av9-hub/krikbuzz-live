import { configSchema } from "../../config.js";
import { deliveryIntervalMs } from "../matches/simulator.js";
import {
  applyDelivery,
  createMatch,
  type Delivery,
} from "../cricket/cricket.js";
import { matchAI } from "./cloudflare.js";
import { batchSize, generateLines } from "./commentary.js";
// Explicit, finite smoke run. Never imports server startup or connects to MongoDB.
async function smoke() {
  const config = configSchema.safeParse({
    ...process.env,
    MATCH_AI_ENABLED: "true",
  });
  if (!config.success) throw Error("Missing server configuration");
  let neurons = 0;
  const generate = matchAI(config.data, (usage) => {
    neurons += usage.neurons;
    console.log(usage);
  });
  if (!generate) throw Error("Workers Free credentials required");
  let state = { ...createMatch(), seq: 1000000 };
  const samples: Delivery[] = [
    4,
    1,
    0,
    6,
    "wide",
    "wicket",
    2,
    3,
    { noBall: 0 },
    1,
    4,
    0,
  ];
  let accepted = 0;
  for (let i = 0; i < samples.length; i += batchSize) {
    const balls = samples.slice(i, i + batchSize).map((delivery) => {
      const next = applyDelivery(state, delivery);
      state = next.state;
      return { ...next.ball, matchId: "demo", inningsEnded: false };
    });
    accepted += (await generateLines(balls, generate)).size;
  }
  const daily = Math.ceil(
    (neurons * (86400000 / deliveryIntervalMs)) / samples.length,
  );
  console.log({
    accepted,
    deliveries: samples.length,
    projectedCommentaryNeuronsPerDay: daily,
    remainingBeforeRetriesChatAndAsk: 10000 - daily,
  });
  if (accepted !== samples.length || daily >= 10000) process.exitCode = 1;
}
smoke().catch(() => {
  console.error(
    "Smoke check unavailable. Verify server configuration, Workers Free credentials, response usage and quota.",
  );
  process.exitCode = 1;
});
