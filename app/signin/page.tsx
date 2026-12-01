import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { telegramBotUsername } from "@/lib/telegram-login";
import { SignInForms } from "./forms";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  telegram_expired: "That Telegram login was too old. Please try again.",
  telegram_bad_signature: "We couldn't verify that Telegram login. Please try again.",
  telegram_linked_elsewhere: "That Telegram account already belongs to another Fahrratte member.",
  telegram_not_configured: "Telegram login isn't set up yet. Use your email for now.",
};

export default async function SignIn({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getCurrentUser()) redirect("/me");
  const { error } = await searchParams;
  return (
    <>
      <h1>Join or sign in</h1>
      <p className="muted">
        No password, no real name. You get a random handle and can change it right away. We only use your email
        for sign-in links; with Telegram we keep nothing but your Telegram account number.
      </p>
      {error && <p className="card">{ERRORS[error] ?? "That didn't work. Please try again."}</p>}
      <SignInForms telegramBot={await telegramBotUsername()} />
    </>
  );
}
