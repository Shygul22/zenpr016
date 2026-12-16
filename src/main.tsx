import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initErrorMonitoring } from "./lib/errorMonitoring";

initErrorMonitoring();

window.addEventListener("vite:preloadError", (event) => {
  const lastReload = Number(sessionStorage.getItem("ott_chunk_reloaded_at") || "0");
  if (Date.now() - lastReload > 10_000) {
    event.preventDefault();
    sessionStorage.setItem("ott_chunk_reloaded_at", String(Date.now()));
    window.location.reload();
  }
});

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
