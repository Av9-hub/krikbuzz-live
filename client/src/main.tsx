import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { api, store } from "./store";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing root element");

createRoot(root).render(
  <Provider store={store}>
    <main className="min-h-screen bg-slate-950 p-8 text-white">
      <h1 className="text-3xl font-bold">Krikbuzz Live</h1>
    </main>
  </Provider>,
);

// Public rendering never waits for session restoration.
void store.dispatch(
  api.endpoints.session.initiate({ action: "refresh" }, { track: false }),
);
