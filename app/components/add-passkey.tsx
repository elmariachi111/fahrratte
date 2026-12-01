"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function AddPasskey({ label = "Add a passkey" }: { label?: string }) {
  const router = useRouter();
  const [status, setStatus] = useState("");
  return (
    <div className="row">
      <button
        type="button"
        onClick={async () => {
          setStatus("");
          const res = await authClient.passkey.addPasskey({ name: deviceName() });
          if (res?.error) setStatus("No passkey was added.");
          else {
            setStatus("Passkey added. Next time, sign in with one tap.");
            router.refresh();
          }
        }}
      >
        {label}
      </button>
      {status && <span className="muted">{status}</span>}
    </div>
  );
}

function deviceName() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad/.test(ua)) return "iPhone or iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Mac/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  return "This device";
}
