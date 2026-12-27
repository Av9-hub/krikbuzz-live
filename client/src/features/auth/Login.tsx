import { useState } from "react";
import { api } from "../../store";
export function Login() {
  const [signup, setSignup] = useState(false);
  const [session, state] = api.useSessionMutation();
  return (
    <form
      className="login"

      onSubmit={(e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        const email = String(fields.get("email")),
          password = String(fields.get("password"));
        void session(
          signup
            ? {
                action: "signup",
                name: String(fields.get("name")),
                email,
                password,
              }
            : { action: "login", email, password },
        );
      }}
    >
      <p>Sign in to ask, chat or predict.</p>
      {signup && (
        <input name="name" placeholder="Name" aria-label="Name" required />
      )}
      <input
        type="email"
        name="email"
        aria-label="Email"
        placeholder="Email"
        required
      />
      <input
        type="password"
        name="password"
        aria-label="Password"
        placeholder={signup ? "Password (8+ characters)" : "Password"}
        minLength={signup ? 8 : 1}
        required
      />
      {state.isError && <p role="alert">Check your details and try again.</p>}
      <button disabled={state.isLoading}>
        {signup ? "Create account" : "Sign in"}
      </button>
      <button
        className="link"
        type="button"

        onClick={() => setSignup(!signup)}
      >
        {signup ? "Use existing account" : "Create account"}
      </button>
    </form>
  );
}
