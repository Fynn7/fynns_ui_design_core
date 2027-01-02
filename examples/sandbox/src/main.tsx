import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { installLegacySupport } from "../../../src/legacy";
import { App } from "./App";

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("Missing #root element");

/** `?legacy=off` shows an old engine without the support, `force` tries it on a new one. */
async function start(root: HTMLElement) {
  const legacy = new URLSearchParams(window.location.search).get("legacy");
  if (legacy !== "off") await installLegacySupport({ force: legacy === "force" });
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void start(rootEl);
