import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
import App from "./App.jsx";
import { loadBrand } from "@/config/brand";

// The panel's brand (name, logo, accent colour) comes from the panel, not the code.
loadBrand().finally(() => {
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
