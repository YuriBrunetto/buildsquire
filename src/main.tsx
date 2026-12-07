import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import OverlayPage from "./pages/overlay";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {window.location.pathname === "/overlay" ? <OverlayPage /> : <App />}
  </React.StrictMode>,
);
