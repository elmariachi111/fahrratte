"use client";
import { useEffect, useState } from "react";
import { TelegramButton } from "../components/telegram-button";
import { authClient } from "@/lib/auth-client";

export function SignInForms({ telegramBot }: { telegramBot: string | null }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [passkeyError, setPasskeyError] = useState("");

  // Offer saved passkeys in the browser's autofill, where supported.
  useEffect(() => {
    if (typeof PublicKeyCredential === "undefined") return;
    PublicKeyCredential.isConditionalMediationAvailable?.().then((ok) => {
      if (ok) void authClient.signIn.passkey({ autoFill: true, fetchOptions: { onSuccess: () => location.assign("/me") } });
    });
  }, []);

  return (
    <>
      <section className="card stack">
        <h2>With a passkey</h2>
        <p className="muted">Fastest if you already added one on this device or phone.</p>
        <div className="row">
          <button
            type="button"
            onClick={async () => {
              setPasskeyError("");
              const { error } = await authClient.signIn.passkey();
              if (error) setPasskeyError("No passkey found. Sign in with email or Telegram first, then add one.");
              else location.assign("/me");
            }}
          >
            Sign in with a passkey
          </button>
        </div>
        {passkeyError && <p className="muted">{passkeyError}</p>}
      </section>

      <section className="card">
        <h2>With your email</h2>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setState("sending");
            const { error } = await authClient.signIn.magicLink({
              email,
              callbackURL: "/me",
              newUserCallbackURL: "/welcome",
            });
            setState(error ? "error" : "sent");
          }}
        >
          <label>
            Email
            <input
              type="email"
              required
              autoComplete="email webauthn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <button type="submit" disabled={state === "sending"}>Send me a link</button>
        </form>
        {state === "sent" && <p>Check your inbox. The link works for 15 minutes.</p>}
        {state === "error" && <p>That didn't work. Try again in a minute.</p>}
      </section>

      {telegramBot && (
        <section className="card">
          <h2>With Telegram</h2>
          <TelegramButton bot={telegramBot} />
        </section>
      )}
    </>
  );
}
