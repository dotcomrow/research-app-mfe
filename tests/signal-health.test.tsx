import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { researchViewFromQuery } from "../src/research-navigation";
import { SignalHealthPanel } from "../src/signal-health";

test("recognizes the in-app Status view separately from research evidence", () => {
  assert.equal(researchViewFromQuery({ view: "status" }), "status");
  assert.equal(researchViewFromQuery({ view: "signals" }), "signals");
  assert.equal(researchViewFromQuery({ view: "/status" }), null);
});

test("renders mixed health outcomes independently and labels missing checks unavailable", () => {
  const checkedAt = "2026-12-28T13:00:00.000Z";
  const html = renderToStaticMarkup(<SignalHealthPanel snapshot={{ ok: true, checks: [
    { key: "website", status: "operational", checked_at: checkedAt },
    { key: "collection-worker", status: "degraded", checked_at: checkedAt },
    { key: "processing-worker", status: "outage", checked_at: checkedAt },
    { key: "ollama", status: "maintenance", checked_at: checkedAt },
    { key: "openwebui", status: "constructor", checked_at: checkedAt },
    { key: "private-check", status: "outage", checked_at: checkedAt },
  ] }}/>);

  assert.match(html, /<h1[^>]*>Signal status<\/h1>/);
  assert.match(html, /Signal website<\/span><span[^>]*>Operational/);
  assert.match(html, /Collection worker<\/span><span[^>]*>Degraded/);
  assert.match(html, /Processing worker<\/span><span[^>]*>Outage/);
  assert.match(html, /Ollama<\/span><span[^>]*>Maintenance/);
  assert.match(html, /Research API<\/span><span[^>]*>Unavailable/);
  assert.match(html, /Async model service<\/span><span[^>]*>Unavailable/);
  assert.match(html, /OpenWebUI<\/span><span[^>]*>Unavailable/);
  assert.match(html, /datetime="2026-12-28T13:00:00.000Z"/i);
  assert.doesNotMatch(html, /private-check/);
});

test("renders all seven checks unavailable if the status feed fails", () => {
  const html = renderToStaticMarkup(<SignalHealthPanel snapshot={{ ok: false, checks: [] }}/>);
  assert.equal((html.match(/>Unavailable<\/span>/g) ?? []).length, 7);
  assert.doesNotMatch(html, /Last checked/);
});
