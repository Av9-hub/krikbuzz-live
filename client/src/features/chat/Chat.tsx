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
    <section aria-labelledby="chat-heading">
      <h2 id="chat-heading">Fan chat</h2>
      <form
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
        <button disabled={isLoading || (signedIn && !text.trim())}>
          {isLoading ? "Checking..." : signedIn ? "Send" : "Sign in"}
        </button>
      </form>
      {error && (
        <p role="alert">{failure("status" in error ? error.status : null)}</p>
      )}
      <div className="between">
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
          Chat unavailable. <button onClick={() => refetch()}>Retry</button>
        </p>
      ) : !page ? (
        <p role="status">Loading chat...</p>
      ) : !page.messages.length ? (
        <p>Be the first to comment.</p>
      ) : (
        <ul aria-live="polite">
          {page.messages.map((message) => (
            <li key={message.id}>
              <strong>{message.name}</strong>{" "}
              <time dateTime={message.createdAt}>
                {new Date(message.createdAt).toLocaleTimeString()}
              </time>
              <p>{message.text}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
