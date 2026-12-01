"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Telegram's login widget. It is a third-party script, so it loads only after
 * the member clicks. Telegram then redirects to our callback, which signs in
 * (or links Telegram to the signed-in account).
 */
export function TelegramButton({ bot, label = "Use Telegram" }: { bot: string; label?: string }) {
  const [show, setShow] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!show || !box.current) return;
    const s = document.createElement("script");
    s.src = "https://telegram.org/js/telegram-widget.js?22";
    s.async = true;
    s.dataset.telegramLogin = bot;
    s.dataset.size = "large";
    s.dataset.radius = "8";
    s.dataset.authUrl = `${location.origin}/api/auth/telegram/callback`;
    box.current.replaceChildren(s);
  }, [show, bot]);
  if (!show) {
    return (
      <>
        <p className="muted">This loads Telegram's login button from telegram.org.</p>
        <button type="button" className="secondary" onClick={() => setShow(true)}>{label}</button>
      </>
    );
  }
  return <div ref={box} />;
}
