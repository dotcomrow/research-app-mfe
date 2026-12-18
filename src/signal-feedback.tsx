import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { NotificationService } from "@dotcomrow/shell-contract";
import { FeedbackBrowserNotifications } from "./feedback-browser-notifications";
import { FEEDBACK_KINDS } from "./feedback-client";
import type { FeedbackInput, FeedbackKind } from "./feedback-client";

export function SignalFeedback({ submitFeedback, notifications }: {
  notifications?: NotificationService;
  submitFeedback: (input: FeedbackInput, signal: AbortSignal) => Promise<string>;
}) {
  const fieldId = useId();
  const [kind, setKind] = useState<FeedbackKind>("feedback");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const submissionId = useRef("");
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  function clearReceipt() {
    submissionId.current = "";
    setError("");
    setReference("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;
    if (subject.trim().length < 5 || message.trim().length < 20) {
      setError("Enter a subject of at least 5 characters and a message of at least 20 characters.");
      return;
    }

    submissionId.current ||= crypto.randomUUID();
    const controller = new AbortController();
    request.current = controller;
    setReference("");
    setError("");
    setSending(true);
    try {
      const receipt = await submitFeedback({
        submissionId: submissionId.current, kind, subject: subject.trim(), message: message.trim(),
      }, controller.signal);
      if (controller.signal.aborted) return;
      setReference(receipt);
      setSubject("");
      setMessage("");
      submissionId.current = "";
    } catch {
      if (!controller.signal.aborted) setError("Signal could not confirm delivery. Your message is still here so you can retry.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setSending(false);
    }
  }

  return <section className="signal-feedback" aria-labelledby={`${fieldId}-heading`}>
    <h1 id={`${fieldId}-heading`}>Send feedback</h1>
    <p>Your message goes privately to the Signal team.</p>
    <form onSubmit={(event) => void submit(event)} aria-busy={sending}>
      <div className="form-row">
        <label htmlFor={`${fieldId}-kind`}>Type</label>
        <select id={`${fieldId}-kind`} className="form-control" value={kind} disabled={sending}
          onChange={(event) => { clearReceipt(); setKind(event.target.value as FeedbackKind); }}>
          {Object.entries(FEEDBACK_KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div className="form-row">
        <label htmlFor={`${fieldId}-subject`}>Subject</label>
        <input id={`${fieldId}-subject`} className="form-control" value={subject} disabled={sending}
          minLength={5} maxLength={100} required onChange={(event) => { clearReceipt(); setSubject(event.target.value); }}/>
      </div>
      <div className="form-row">
        <label htmlFor={`${fieldId}-message`}>Message</label>
        <textarea id={`${fieldId}-message`} className="form-control" value={message} disabled={sending}
          minLength={20} maxLength={5000} required onChange={(event) => { clearReceipt(); setMessage(event.target.value); }}/>
      </div>
      <button className="button primary" type="submit" disabled={sending}>{sending ? "Sending…" : "Send feedback"}</button>
    </form>
    {error ? <p className="error-banner" role="alert">{error}</p> : null}
    <div role="status">{reference ? <p>Feedback sent. Reference #{reference}.</p> : null}</div>
    {reference && notifications ? <FeedbackBrowserNotifications notifications={notifications}/> : null}
  </section>;
}
