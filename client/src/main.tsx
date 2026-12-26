import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { api, store } from "./store";
import "./index.css";
import { Predictions } from "./features/predictions/Predictions";

const root = document.getElementById("root");
if (!root) throw new Error("Missing root element");

createRoot(root).render(
  <Provider store={store}>
    <Predictions />
  </Provider>,
);

// Public rendering never waits for session restoration.
void store.dispatch(
  api.endpoints.session.initiate({ action: "refresh" }, { track: false }),
);
