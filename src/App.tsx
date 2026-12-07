import { WebviewWindow } from "@tauri-apps/api/webviewWindow";

function App() {
  async function createOverlay() {
    const existing = await WebviewWindow.getByLabel("overlay");

    if (existing) {
      await existing.show();
      await existing.setFocus();
    } else {
      const overlay = new WebviewWindow("overlay", {
        url: "/overlay",
        width: 300,
        height: 400,
        decorations: false,
        transparent: true,
        alwaysOnTop: true,
        skipTaskbar: true,
        shadow: true,
      });

      overlay.once("tauri://created", () => console.log("window created"));
      overlay.once("tauri://error", (e) => console.error(e));
    }
  }

  return (
    <main className="app-container">
      <h1>Floaty - AoE II Build Companion</h1>

      <button
        type="button"
        className="bg-amber-700 font-bold"
        onClick={() => createOverlay()}
      >
        Create Overlay
      </button>
    </main>
  );
}

export default App;
