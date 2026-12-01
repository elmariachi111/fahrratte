import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { telegramBotUsername } from "@/lib/telegram-login";
import { TelegramButton } from "../../components/telegram-button";

export const dynamic = "force-dynamic";

export default async function LinkTelegram() {
  if (!(await getCurrentUser())) redirect("/signin");
  const bot = await telegramBotUsername();
  return (
    <>
      <h1>Link Telegram</h1>
      <p className="muted">
        After linking, you can sign in with Telegram too. We store only your Telegram account number, not your
        name, username or photo.
      </p>
      {bot ? <TelegramButton bot={bot} label="Link Telegram" /> : <p>Telegram isn't set up on this server yet.</p>}
    </>
  );
}
