"use client";

import { useEffect, useState } from "react";

export default function InstallApp() {
  const [prompt, setPrompt] = useState(null);
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    setStandalone(window.matchMedia("(display-mode: standalone)").matches);
    const onPrompt = (event) => {
      event.preventDefault();
      setPrompt(event);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (standalone) return <span className="hint">Installed</span>;
  if (prompt) {
    return (
      <button
        type="button"
        className="install"
        onClick={() => {
          prompt.prompt();
          setPrompt(null);
        }}
      >
        Install app
      </button>
    );
  }
  return <span className="hint">Install from the Chrome or Edge address bar</span>;
}
