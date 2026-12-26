import { useState } from "react";
import { chatApi } from "./chat-api";

function failure(status: unknown) {
  switch (status) {
    case 400:
      return "Enter a single line of up to 280 characters.";
    case 401:
      return "Please sign in again.";
    case 422:
      return "Message blocked. Please keep the discussion respectful.";
    case 429:
      return "Five attempts per ten seconds. Please wait.";
    case 503:
      return "Moderation unavailable. Your message was not posted.";
    default:
      return "Could not confirm delivery. Check the chat before retrying.";
  }
}

export function Chat({
  signedIn,
  login,
}: {
  signedIn: boolean;
  login: () => void;
}) {
  const [before, setBefore] = useState<string>();
  const { currentData: page, isError, refetch } = chatApi.useChatQuery(before);
  const [text, setText] = useState("");
  const [post, { error, isLoading, reset }] = chatApi.usePostChatMutation();
  return (
    <section
      className="mt-5 rounded-2xl bg-slate-900 p-5"
      aria-labelledby="chat-heading"
    >
      <h2 id="chat-heading" className="mb-4 text-xl font-bold">
        Fan chat
      </h2>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!signedIn) return login();
          const result = await post({ text });
          if (result.data) {
            setText("");
            setBefore(undefined);
          }
        }}
      >
        <input
          className="min-w-0 flex-1 rounded-lg bg-slate-800 p-3"
          aria-label="Chat message"
          placeholder="Join the conversation"
          maxLength={280}
          value={text}
          disabled={isLoading}
          onChange={(e) => {
            setText(e.target.value);
            if (error) reset();
          }}
        />
        <button
          className="rounded-lg bg-teal-300 px-4 font-bold text-slate-950 disabled:opacity-60"
          disabled={isLoading || (signedIn && !text.trim())}
        >
          {isLoading ? "Checking..." : "Send"}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-amber-200">
          {failure("status" in error ? error.status : null)}
        </p>
      )}
      <div className="mt-4 flex justify-between text-sm text-teal-300">
        {before ? (
          <button onClick={() => setBefore(undefined)}>Back to latest</button>
        ) : (
          <span>Latest first</span>
        )}
        {page?.nextCursor && (
          <button onClick={() => setBefore(page.nextCursor!)}>
            Older messages
          </button>
        )}
      </div>
      {isError ? (
        <p role="alert">
          Chat unavailable.{" "}
          <button className="underline" onClick={() => refetch()}>
            Retry
          </button>
        </p>
      ) : !page ? (
        <p role="status">Loading chat...</p>
      ) : !page.messages.length ? (
        <p className="mt-3 text-slate-400">Be the first to comment.</p>
      ) : (
        <ul className="mt-2 max-h-96 overflow-y-auto" aria-live="polite">
          {page.messages.map((message) => (
            <li
              key={message.id}
              className="break-words border-t border-slate-800 py-3"
            >
              <strong>{message.name}</strong>{" "}
              <time
                className="text-xs text-slate-400"
                dateTime={message.createdAt}
              >
                {new Date(message.createdAt).toLocaleTimeString()}
              </time>
              <p className="whitespace-pre-wrap break-all">{message.text}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
