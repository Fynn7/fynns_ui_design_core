import { TokenDraftProvider } from "./state/TokenDraftProvider";
import { PlaygroundTargetProvider } from "./state/PlaygroundTargetProvider";
import { LocaleProvider } from "./i18n";
import { ChatThinkingReferenceDemo } from "./components/ChatThinkingReferenceDemo";
import { ChatThinkingDetailsDemo } from "./components/ChatThinkingDetailsDemo";
import { ChatThinkingClockDemo } from "./components/ChatThinkingClockDemo";
import { MobileDemo } from "./mobile/MobileDemo";
import { SandboxShell } from "./shell/SandboxShell";
import "./sandbox.css";

export function App() {
  // The phone demo takes the whole viewport, outside the sandbox chrome.
  if (new URLSearchParams(window.location.search).get("demo") === "mobile") return <MobileDemo />;
  return (
    <LocaleProvider>
      <TokenDraftProvider>
        <PlaygroundTargetProvider>
          {new URLSearchParams(window.location.search).get("demo") === "thinking-reference"
            ? <ChatThinkingReferenceDemo />
            : new URLSearchParams(window.location.search).get("demo") === "thinking-details"
            ? <ChatThinkingDetailsDemo inConversation />
            : new URLSearchParams(window.location.search).get("demo") === "thinking-clock"
            ? <ChatThinkingClockDemo inConversation />
            : <SandboxShell />}
        </PlaygroundTargetProvider>
      </TokenDraftProvider>
    </LocaleProvider>
  );
}
