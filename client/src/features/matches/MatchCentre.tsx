import { useState, useRef } from "react";
import { useSelector } from "react-redux";
import { api, type store } from "../../store";
import { Login } from "../auth/Login";
import { Predictions } from "../predictions/Predictions";
import { Ask } from "../ai/MatchInsights";
import { Chat } from "../chat/Chat";
import { matches, useLive } from "./live";
import { Board, Feed, Players } from "./Score";

const tabs = [
  "Commentary",
  "Scorecard",
  "Predictions",
  "Leaderboard",
  "Chat",
  "Ask the Match",
];

export function MatchCentre() {
  const [tab, select] = useState(tabs[0]);
  const dialog = useRef<HTMLDialogElement>(null);
  const [opening, setOpening] = useState(0);
  const user = useSelector(
    (s: ReturnType<typeof store.getState>) => s.auth?.user,
  );
  const [session, logout] = api.useSessionMutation();
  const [simulate, command] = matches.useSimulateMutation();
  const { snapshot, status, balls } = useLive();
  const { data: card, isError, refetch } = matches.useCardQuery();
  const login = () => dialog.current?.showModal();
  const access = { signedIn: !!user, login };
  const picks = <Predictions userId={user?.id} login={login} />;
  return (
    <>
      <header>
        <div className="between wrap">
          <div className="brand">
            <svg viewBox="0 0 40 40" width="34" aria-hidden="true">
              <circle cx="20" cy="20" r="19" fill="currentColor" />
              <path
                d="M4 27 Q24 29 30 3 M8 33 Q31 32 36 10"
                stroke="white"
                strokeWidth="2"
                fill="none"
              />
            </svg>
            Krikbuzz <em>Live</em>
          </div>
          {user ? (
            <div className="account">
              <bdi title={user.name}>{user.name}</bdi>
              <button
                disabled={logout.isLoading}
                onClick={() => void session({ action: "logout" })}
              >
                {logout.isError ? "Retry sign out" : "Sign out"}
              </button>
            </div>
          ) : (
            <button onClick={login}>Sign in</button>
          )}
        </div>
      </header>
      {!user && (
        <dialog
          ref={dialog}
          aria-label="Fan account"
          onClose={() => setOpening((value) => value + 1)}
        >
          <div className="between">
            <h2>Fan account</h2>
            <button className="link" onClick={() => dialog.current?.close()}>
              Close
            </button>
          </div>
          <Login key={opening} />
        </dialog>
      )}
      <main className="wrap">
        <div className="between intro">
          <b>Match centre</b>
          <span>Simulated match</span>
        </div>
        {user?.role === "admin" && (
          <button disabled={command.isLoading} onClick={() => void simulate()}>
            {command.isError
              ? "Check score before retrying"
              : "Simulate delivery"}
          </button>
        )}
        {(snapshot.isError || isError) && (
          <p role="alert">
            Match updates unavailable.{" "}
            <button
              onClick={() => {
                if (snapshot.isError) void snapshot.refetch();
                if (isError) void refetch();
              }}
            >
              Retry
            </button>
          </p>
        )}
        {card ? (
          <Board
            card={card}
            balls={balls}
            status={snapshot.isError ? "Disconnected" : status}
          />
        ) : (
          !isError && <p role="status">Loading scoreboard…</p>
        )}
        {status === "Disconnected" && (
          <button onClick={() => location.reload()}>Reload match</button>
        )}
        <nav aria-label="Match views">
          {tabs.map((name) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => select(name)}
            >
              {name}
            </button>
          ))}
        </nav>
        <div className="layout" data-predict={tab === "Predictions"}>
          <section
            className="panel"
            aria-label={tab === "Predictions" ? "Leaderboard" : tab}
          >
            {tab === "Commentary" && <Feed balls={balls} />}
            {tab === "Scorecard" &&
              (card ? (
                <>
                  <Players card={card.current} full />
                  {card.first && (
                    <details>
                      <summary>First innings · {card.first.team}</summary>
                      <Players card={card.first} full />
                    </details>
                  )}
                </>
              ) : (
                <p>Scorecard unavailable</p>
              ))}

            {(tab === "Leaderboard" || tab === "Predictions") && (
              <Predictions ranks login={login} />
            )}
            {tab === "Chat" && <Chat {...access} />}
            {tab === "Ask the Match" && <Ask {...access} />}
          </section>
          <aside
            className="panel"
            data-selected={tab === "Predictions"}
            aria-label="Predictions"
          >
            {picks}
          </aside>
        </div>
      </main>
    </>
  );
}
