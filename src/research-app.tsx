import { createRoot, type Root } from "react-dom/client";
import { SignalApp, type ResearchView } from "./signal-app";
import signalStyles from "./signal.css";

export type ResearchAppOptions = {
  initialView?: ResearchView;
  defaultTheme?: "auto" | "light" | "dark";
  userName?: string;
  workspaceName?: string;
  onNotify?: (message: string) => void;
};

export type ResearchAppHandle = { unmount(): void };

export function mountResearchApp(element: HTMLElement, options: ResearchAppOptions = {}): ResearchAppHandle {
  const shadow = element.shadowRoot ?? element.attachShadow({ mode: "open" });
  shadow.replaceChildren();

  const style = document.createElement("style");
  style.textContent = signalStyles;
  const app = document.createElement("div");
  app.id = "suncoast-signal-root";
  shadow.append(style, app);

  const root: Root = createRoot(app);
  root.render(
    <SignalApp
      initialView={options.initialView}
      defaultTheme={options.defaultTheme}
      userName={options.userName}
      workspaceName={options.workspaceName}
      onNotify={options.onNotify}
    />,
  );

  return {
    unmount() {
      root.unmount();
      shadow.replaceChildren();
    },
  };
}
