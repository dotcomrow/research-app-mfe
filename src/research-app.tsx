import type { NotificationService } from "@dotcomrow/shell-contract";
import { createRoot, type Root } from "react-dom/client";
import { LiveResearchApp, type ResearchSelectionStore } from "./live-research-app";
import type { ResearchNavigationStore } from "./research-navigation";
import type { ResearchApiClient } from "./research-api";
import { SignalApp, type ResearchView } from "./signal-app";
import signalStyles from "./signal.css";

export type ResearchAppOptions = {
  initialView?: ResearchView;
  defaultTheme?: "auto" | "light" | "dark";
  userName?: string;
  workspaceName?: string;
  signalHealth?: unknown;
  onNotify?: (message: string) => void;
  api?: ResearchApiClient;
  selectionStore?: ResearchSelectionStore;
  navigationStore?: ResearchNavigationStore;
  notifications?: NotificationService;
};

export type ResearchAppHandle = { unmount(): void };

type SuncoastStyleGlobals = typeof globalThis & {
  __SUNCOAST_CSP_NONCE__?: string;
  __webpack_nonce__?: string;
};

function readStyleNonce(): string {
  const globals = globalThis as SuncoastStyleGlobals;
  const nonce = globals.__SUNCOAST_CSP_NONCE__ ?? globals.__webpack_nonce__;
  return typeof nonce === "string" ? nonce.trim() : "";
}

export function mountResearchApp(element: HTMLElement, options: ResearchAppOptions = {}): ResearchAppHandle {
  const ownerDocument = element.ownerDocument;
  const shadow = element.shadowRoot ?? element.attachShadow({ mode: "open" });
  shadow.replaceChildren();

  const style = ownerDocument.createElement("style");
  const nonce = readStyleNonce();
  if (nonce) {
    style.nonce = nonce;
  }
  style.textContent = signalStyles;
  const app = ownerDocument.createElement("div");
  app.id = "suncoast-signal-root";
  shadow.append(style, app);

  const floatingHost = options.api ? ownerDocument.createElement("div") : null;
  const floatingApp = floatingHost ? ownerDocument.createElement("div") : null;
  if (floatingHost && floatingApp) {
    floatingHost.setAttribute("data-suncoast-research-floating-layer", "true");
    const floatingShadow = floatingHost.attachShadow({ mode: "open" });
    const floatingStyle = ownerDocument.createElement("style");
    if (nonce) floatingStyle.nonce = nonce;
    floatingStyle.textContent = `:host { position: fixed; inset: 0; z-index: 40; pointer-events: none; }\n${signalStyles}`;
    floatingShadow.append(floatingStyle, floatingApp);
    ownerDocument.body.appendChild(floatingHost);
  }

  const root: Root = createRoot(app);
  const setOverlayActive = (active: boolean) => {
    if (active) {
      element.setAttribute("data-shell-overlay-active", "true");
      return;
    }
    element.removeAttribute("data-shell-overlay-active");
  };
  root.render(
    options.api ? <LiveResearchApp
      api={options.api}
      notifications={options.notifications}
      selectionStore={options.selectionStore}
      navigationStore={options.navigationStore}
      initialView={options.initialView}
      defaultTheme={options.defaultTheme}
      userName={options.userName}
      workspaceName={options.workspaceName}
      signalHealth={options.signalHealth}
      onNotify={options.onNotify}
      onOverlayChange={setOverlayActive}
      floatingLayer={floatingApp ?? undefined}
    /> : <SignalApp
      initialView={options.initialView}
      navigationStore={options.navigationStore}
      defaultTheme={options.defaultTheme}
      userName={options.userName}
      workspaceName={options.workspaceName}
      onNotify={options.onNotify}
      onOverlayChange={setOverlayActive}
      signalHealth={options.signalHealth}
    />,
  );

  return {
    unmount() {
      root.unmount();
      setOverlayActive(false);
      floatingHost?.remove();
      shadow.replaceChildren();
    },
  };
}
