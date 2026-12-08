import { useEffect, useRef, useState, type FormEvent } from "react";
import { getGuideSession, listenForGuideProgress, openOverlay, replaceGuide, type GuideSession } from "./domain/guide-session";
import { fetchAoeCompanionGuide } from "./importers/fetch-aoe-companion-guide";

type LauncherActivity = "importing" | "opening" | "reopening";

function importError(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";

  if (message.includes("HTTP 404") || message.includes("HTTP 410")) {
    return "That guide could not be found. Check the link or try another public guide.";
  }
  if (message.includes("in time") || message.includes("Could not reach")) {
    return "AoE Companion did not respond. Check your connection and try again.";
  }
  return message
    ? `${message} Check the link and try again.`
    : "Could not import the guide. Check the link and try again.";
}

function App() {
  const pending = useRef(false);
  const urlInput = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [session, setSession] = useState<GuideSession | null>(null);
  const [activity, setActivity] = useState<LauncherActivity | null>(null);
  const [formError, setFormError] = useState("");
  const [overlayError, setOverlayError] = useState("");

  function acceptSession(snapshot: GuideSession) {
    setSession((current) => !current || snapshot.revision > current.revision ? snapshot : current);
  }

  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;

    async function connect() {
      // Listen before reading the snapshot so a step change during launch is picked up.
      unlisten = await listenForGuideProgress((snapshot) => {
        if (!disposed) acceptSession(snapshot);
      }).catch((reason: unknown) => {
        console.error("Could not listen for guide progress", reason);
        return undefined;
      });
      if (disposed) {
        unlisten?.();
        return;
      }
      const snapshot = await getGuideSession();
      if (!disposed && snapshot) acceptSession(snapshot);
    }

    void connect().catch((reason: unknown) => console.error("Could not read the active guide", reason));
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  async function showGuide(guideUrl?: string) {
    if (pending.current) return;
    pending.current = true;
    setFormError("");
    setOverlayError("");

    try {
      if (guideUrl !== undefined) {
        setActivity("importing");
        try {
          const guide = await fetchAoeCompanionGuide(guideUrl);
          acceptSession(await replaceGuide(guide));
          setUrl("");
        } catch (reason) {
          setFormError(importError(reason));
          return;
        }
      }

      setActivity(guideUrl === undefined ? "reopening" : "opening");
      try {
        await openOverlay();
      } catch (reason) {
        console.error("Could not open the overlay", reason);
        setOverlayError("Could not open the overlay. Select Reopen overlay to try again.");
      }
    } finally {
      pending.current = false;
      setActivity(null);
    }
  }

  function submitGuide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;

    const guideUrl = url.trim();
    if (!guideUrl) {
      setFormError("Paste a public AoE Companion guide URL.");
      urlInput.current?.focus();
      return;
    }
    void showGuide(guideUrl);
  }

  const busy = activity !== null;
  const importLabel = activity === "importing" ? "Importing guide…"
    : activity === "opening" ? "Opening overlay…" : "Import and open overlay";

  return (
    <main className="launcher">
      <div className="launcher-content">
        <header className="launcher-brand">
          <span className="launcher-mark" aria-hidden="true" />
          Floaty
        </header>

        <div className="launcher-welcome">
          <h1>Ready for your next match?</h1>
          <p>Follow your Age of Empires II build order in an overlay, one step at a time.</p>
        </div>

        <form className="launcher-import" noValidate onSubmit={submitGuide}>
          <label htmlFor="guide-url">AoE Companion guide URL</label>
          <div className="launcher-form-row">
            <input
              className="control"
              ref={urlInput}
              id="guide-url"
              type="url"
              value={url}
              disabled={busy}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="https://aoecompanion.com/…"
              aria-invalid={formError ? true : undefined}
              aria-describedby={formError ? "guide-help guide-error" : "guide-help"}
              onChange={(event) => {
                setUrl(event.target.value);
                setFormError("");
              }}
            />
            <button className="control button button-primary launcher-primary" type="submit" disabled={busy}>
              {importLabel}
            </button>
          </div>
          <p id="guide-help" className="launcher-message text-muted">
            {session ? "Importing a new guide replaces this session and starts at step 1."
              : "Paste a link to a public community or essential guide."}
          </p>
          {formError && <p id="guide-error" className="launcher-message text-error" role="alert">{formError}</p>}
        </form>

        {session && (
          <section className="launcher-session" aria-labelledby="session-heading">
            <h2 id="session-heading">Current session</h2>
            <div className="launcher-session-row">
              <div className="launcher-guide">
                <h3>{session.build.title}</h3>
                <p className="progress-text">Step {session.stepIndex + 1} of {session.build.steps.length}</p>
              </div>
              <button
                className="control button launcher-secondary"
                type="button"
                disabled={busy}
                onClick={() => void showGuide()}
              >
                {activity === "reopening" ? "Opening overlay…" : "Reopen overlay"}
              </button>
            </div>
            {overlayError && <p className="launcher-message text-error" role="alert">{overlayError}</p>}
          </section>
        )}

        <p className="sr-only" role="status">
          {activity === "importing" && "Importing guide…"}
          {(activity === "opening" || activity === "reopening") && "Opening overlay…"}
        </p>
      </div>
    </main>
  );
}

export default App;
