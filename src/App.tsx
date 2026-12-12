import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { getGuideSession, listenForGuideProgress, openOverlay, replaceGuide, type GuideSession } from "./domain/guide-session";
import buildsquireMark from "../docs/assets/buildsquire.svg";
import { listSavedBuilds, readSavedBuild, saveBuild, type SavedBuild } from "./domain/saved-builds";
import { fetchAoeCompanionGuide } from "./importers/fetch-aoe-companion-guide";

type LauncherActivity = "importing" | "opening" | "reopening" | "saving" | { savedKey: string };
type SavedLibrary = { state: "loading" | "unavailable" } | { state: "ready"; builds: SavedBuild[] };
type GuideAction = { kind: "import"; url: string } | { kind: "saved"; key: string }
  | { kind: "reopen"; savedKey?: string };
type SavedOpenError = { key: string; stage: "read" | "overlay" };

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
  const libraryRequest = useRef(0);
  const urlInput = useRef<HTMLInputElement>(null);
  const savedErrorMessage = useRef<HTMLParagraphElement>(null);
  const focusImport = useRef(false);
  const [url, setUrl] = useState("");
  const [importExpanded, setImportExpanded] = useState(false);
  const [session, setSession] = useState<GuideSession | null>(null);
  const [activity, setActivity] = useState<LauncherActivity | null>(null);
  const [formError, setFormError] = useState("");
  const [overlayError, setOverlayError] = useState("");
  const [library, setLibrary] = useState<SavedLibrary>({ state: "loading" });
  const [savedOpenError, setSavedOpenError] = useState<SavedOpenError | null>(null);
  const [unsavedGeneration, setUnsavedGeneration] = useState<number | null>(null);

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

  const loadSavedBuilds = useCallback(async () => {
    const request = ++libraryRequest.current;
    setLibrary({ state: "loading" });
    setSavedOpenError(null);
    try {
      const builds = await listSavedBuilds();
      if (request === libraryRequest.current) setLibrary({ state: "ready", builds });
    } catch (reason) {
      if (request !== libraryRequest.current) return;
      console.error("Could not list saved builds", reason);
      setLibrary({ state: "unavailable" });
    }
  }, []);

  useEffect(() => {
    void loadSavedBuilds();
    return () => { libraryRequest.current++; };
  }, [loadSavedBuilds]);

  useEffect(() => {
    if (importExpanded && focusImport.current) {
      focusImport.current = false;
      urlInput.current?.focus();
    }
  }, [importExpanded]);

  useEffect(() => {
    if (savedOpenError) savedErrorMessage.current?.scrollIntoView({ block: "nearest" });
  }, [savedOpenError]);

  async function runAction(nextActivity: LauncherActivity, action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setActivity(nextActivity);

    try {
      await action();
    } finally {
      pending.current = false;
      setActivity(null);
    }
  }

  async function persistImport(snapshot: GuideSession) {
    try {
      const builds = await saveBuild(snapshot.build);
      // A startup read may have captured the library before this import.
      libraryRequest.current++;
      setLibrary({ state: "ready", builds });
      setUnsavedGeneration(null);
    } catch (reason) {
      console.error("Could not save the imported build", reason);
      setUnsavedGeneration(snapshot.generation);
    }
  }

  function showGuide(action: GuideAction) {
    const savedKey = action.kind === "saved" ? action.key
      : action.kind === "reopen" ? action.savedKey : undefined;
    const nextActivity = savedKey ? { savedKey } : action.kind === "import" ? "importing" : "reopening";
    return runAction(nextActivity, async () => {
      setFormError("");
      setOverlayError("");
      setSavedOpenError(null);

      if (action.kind === "import") {
        let snapshot: GuideSession;
        try {
          const guide = await fetchAoeCompanionGuide(action.url);
          snapshot = await replaceGuide(guide);
        } catch (reason) {
          setFormError(importError(reason));
          return;
        }
        acceptSession(snapshot);
        setUrl("");
        await persistImport(snapshot);
      }

      if (action.kind === "saved") {
        try {
          const guide = await readSavedBuild(action.key);
          acceptSession(await replaceGuide(guide));
          setUnsavedGeneration(null);
        } catch (reason) {
          console.error("Could not open the saved build", reason);
          setSavedOpenError({ key: action.key, stage: "read" });
          return;
        }
      }

      if (action.kind === "import") setActivity("opening");
      try {
        await openOverlay();
      } catch (reason) {
        console.error("Could not open the overlay", reason);
        if (savedKey) setSavedOpenError({ key: savedKey, stage: "overlay" });
        else setOverlayError("Could not open the overlay. Use the current session to try again.");
      }
    });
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
    setImportExpanded(true);
    void showGuide({ kind: "import", url: guideUrl });
  }

  const busy = activity !== null;
  const openingSavedKey = typeof activity === "object" ? activity?.savedKey : undefined;
  const hasSaved = library.state === "ready" && library.builds.length > 0;
  const sourceUrl = session?.build.sourceUrl;
  const activeKey = sourceUrl && URL.canParse(sourceUrl) ? new URL(sourceUrl).pathname.replace(/\/$/, "") : undefined;
  const importLabel = activity === "importing" ? "Importing guide…"
    : activity === "opening" ? "Opening overlay…" : "Import and open overlay";

  return (
    <main className="launcher">
      <div className="launcher-content">
        <header className="launcher-brand">
          <img className="launcher-mark" src={buildsquireMark} alt="" width={32} height={32} />
          <h1>BuildSquire</h1>
        </header>

        {!hasSaved && (
          <div className="launcher-welcome">
            <h2>Ready for your next match?</h2>
            <p>Follow your Age of Empires II build order in an overlay, one step at a time.</p>
          </div>
        )}

        {session && (
          <section className="launcher-session" aria-labelledby="session-heading">
            <h2 id="session-heading">Current session</h2>
            <div className="launcher-session-row">
              <div className="launcher-guide">
                <h3>{session.build.title}</h3>
                <p className="progress-text">Step {session.stepIndex + 1} of {session.build.steps.length}</p>
              </div>
              <button
                className="control button button-primary launcher-secondary"
                type="button"
                aria-disabled={busy}
                onClick={() => void showGuide({ kind: "reopen" })}
              >
                {activity === "reopening" ? "Opening overlay…" : `Resume at step ${session.stepIndex + 1}`}
              </button>
            </div>
            {overlayError && <p className="launcher-message text-error" role="alert">{overlayError}</p>}
            {unsavedGeneration === session.generation && (
              <div className="launcher-retry">
                <p className="launcher-message text-error" role="alert">This build could not be saved for offline use.</p>
                <button
                  className="control button"
                  type="button"
                  aria-disabled={busy}
                  onClick={() => void runAction("saving", () => persistImport(session))}
                >
                  {activity === "saving" ? "Saving…" : "Retry save"}
                </button>
              </div>
            )}
          </section>
        )}

        <section className="launcher-library" aria-labelledby="saved-builds-heading">
          <h2 id="saved-builds-heading">Saved builds</h2>
          {library.state === "loading" && <p className="launcher-message text-muted" role="status">Loading saved builds…</p>}
          {library.state === "unavailable" && (
            <div className="launcher-retry">
              <p className="launcher-message text-error" role="alert">Could not load saved builds.</p>
              <button className="control button" type="button" disabled={busy} onClick={() => void loadSavedBuilds()}>
                Retry loading
              </button>
            </div>
          )}
          {library.state === "ready" && (
            library.builds.length === 0 ? (
              <p className="launcher-message text-muted">Imported builds appear here and are available offline.</p>
            ) : (
              <>
                {session && (
                  <p className="launcher-library-help text-muted">Starting a saved build replaces your current session.</p>
                )}
                <ul className="launcher-saved-list" role="list">
                  {library.builds.map(({ key, title, stepCount }, index) => {
                    const opening = openingSavedKey === key;
                    const error = savedOpenError?.key === key ? savedOpenError : null;
                    const retryOverlay = error?.stage === "overlay";
                    const countId = `saved-count-${index}`;
                    const errorId = `saved-error-${index}`;
                    const actionLabel = opening ? "Opening…"
                      : retryOverlay ? "Retry overlay"
                      : activeKey === key ? "Restart at step 1" : "Start at step 1";
                    return (
                      <li key={key}>
                        <button
                          className={`control button launcher-saved-open${opening ? " is-opening" : ""}`}
                          type="button"
                          aria-label={`${title}, ${actionLabel}`}
                          aria-describedby={error ? `${countId} ${errorId}` : countId}
                          aria-disabled={busy}
                          onClick={() => void showGuide(retryOverlay
                            ? { kind: "reopen", savedKey: key }
                            : { kind: "saved", key })}
                        >
                          <span className="launcher-saved-title">{title}</span>
                          <span className="progress-text" id={countId}>{stepCount} {stepCount === 1 ? "step" : "steps"}</span>
                          <span className="launcher-saved-action" aria-hidden="true">{actionLabel}</span>
                        </button>
                        {error && (
                          <p ref={savedErrorMessage} id={errorId} className="launcher-message launcher-saved-error text-error" role="alert">
                            {retryOverlay ? "Build loaded. Could not open the overlay."
                              : "Could not open this saved build. Try again or import it from AoE Companion."}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )
          )}
        </section>

        <div className="launcher-import-section">
          {hasSaved && (
            <button
              className="control button launcher-import-toggle"
              type="button"
              aria-expanded={importExpanded}
              aria-controls="launcher-import"
              disabled={busy}
              onClick={(event) => {
                if (importExpanded) event.currentTarget.focus();
                focusImport.current = !importExpanded;
                setImportExpanded(!importExpanded);
              }}
            >
              {importExpanded ? "Hide import form" : "Import build"}
            </button>
          )}
          <form
            id="launcher-import"
            className="launcher-import"
            hidden={hasSaved && !importExpanded}
            noValidate
            onSubmit={submitGuide}
          >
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
                  setImportExpanded(true);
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
        </div>

        <p className="sr-only" role="status">
          {activity === "importing" && "Importing guide…"}
          {(activity === "opening" || activity === "reopening" || openingSavedKey) && "Opening overlay…"}
        </p>
      </div>
    </main>
  );
}

export default App;
