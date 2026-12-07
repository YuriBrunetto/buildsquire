import { invoke } from "@tauri-apps/api/core";
import { useRef } from "react";

function App() {
  const openingOverlay = useRef(false);

  async function openOverlay() {
    if (openingOverlay.current) return;

    openingOverlay.current = true;
    try {
      await invoke("open_overlay");
    } catch (error) {
      console.error("Could not open the overlay", error);
    } finally {
      openingOverlay.current = false;
    }
  }

  return (
    <main className="app-container">
      <h1>Floaty - AoE II Build Companion</h1>

      <button
        type="button"
        className="bg-amber-700 font-bold"
        onClick={openOverlay}
      >
        Create Overlay
      </button>
    </main>
  );
}

export default App;
