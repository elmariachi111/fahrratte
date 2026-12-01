"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sent" | "error">("idle");
  return (
    <>
      <h1>Sign in</h1>
      <p className="muted">
        We send you a link. No password, no real name: you pick a handle after signing in. Your email is
        only used for sign-in links.
      </p>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const { error } = await authClient.signIn.magicLink({ email, callbackURL: "/me" });
          setState(error ? "error" : "sent");
        }}
      >
        <label>
          Email
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button type="submit">Send me a link</button>
      </form>
      {state === "sent" && <p>Check your inbox.</p>}
      {state === "error" && <p>That didn't work. Try again in a minute.</p>}
    </>
  );
}
