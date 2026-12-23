import { z } from "zod";
import { app } from "./app.js";

const port = z.coerce
  .number()
  .int()
  .min(1)
  .max(65535)
  .default(4000)
  .parse(process.env.PORT);

app.listen(port, "127.0.0.1", () => {
  console.log(`Listening on http://127.0.0.1:${port}`);
});
