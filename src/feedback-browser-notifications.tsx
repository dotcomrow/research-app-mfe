import { useEffect, useRef, useState } from "react";
import type { NotificationContext, NotificationService } from "@dotcomrow/shell-contract";

function registered(context: NotificationContext): boolean {
  return context.available && Boolean(context.subscriptionId);
}

export function FeedbackBrowserNotifications({ notifications }: {
  notifications: Pick<NotificationService, "getContext" | "subscribe" | "requestPermission">;
}) {
  const [context, setContext] = useState<NotificationContext | null>(null);
  const [registeredHere, setRegisteredHere] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);

  useEffect(() => {
    let active = true;
    let receivedUpdate = false;
    const unsubscribe = notifications.subscribe((next) => {
      receivedUpdate = true;
      setContext(next);
    });
    void notifications.getContext().then((result) => {
      if (active && !receivedUpdate && result.ok) setContext(result.value);
    }).catch(() => undefined);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [notifications]);

  async function registerBrowser() {
    if (pending.current) return;
    pending.current = true;
    setRequesting(true);
    setError("");
    try {
      const result = await notifications.requestPermission();
      if (!result.ok) {
        setError("Couldn’t register this browser. Try again.");
        return;
      }
      setContext(result.value);
      setRegisteredHere(registered(result.value));
      if (result.value.permission !== "denied" && result.value.permission !== "unsupported" && !registered(result.value)) {
        setError(result.value.permission === "default"
          ? "Choose Allow in the browser prompt to enable notifications."
          : "Couldn’t register this browser. Try again.");
      }
    } catch {
      setError("Couldn’t register this browser. Try again.");
    } finally {
      pending.current = false;
      setRequesting(false);
    }
  }

  if (!context) return null;
  if (registered(context)) return registeredHere ? <p role="status">This browser is registered for Signal notifications.</p> : null;
  if (context.permission === "denied") return <p>Allow notifications for Signal in your browser settings to register this device.</p>;
  if (context.permission === "unsupported" || context.reason === "browser_push_unsupported") {
    return <p>Browser notifications are unavailable here. On iPhone or iPad, open Signal from your Home Screen.</p>;
  }

  return <div className="feedback-notification-registration">
    <button className="button" type="button" disabled={requesting} onClick={() => void registerBrowser()}>
      {requesting ? "Registering browser…" : "Enable browser notifications"}
    </button>
    {error ? <p role="alert">{error}</p> : null}
  </div>;
}
