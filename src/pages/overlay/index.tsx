import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { getGuideSession, listenForGuideReplacement, moveGuideStep } from "../../domain/guide-session";
import type { GuideSession, StepDirection } from "../../domain/guide-session";

function useGuideSession() {
  const [session, setSession] = useState<GuideSession | null>();
  const [loadError, setLoadError] = useState(false);

  function acceptSnapshot(snapshot: GuideSession | null) {
    setSession((current) =>
      !current || (snapshot && snapshot.revision > current.revision) ? snapshot : current,
    );
  }

  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;

    async function connect() {
      try {
        // Subscribe before reading so a replacement during mount cannot fall between the two.
        const stop = await listenForGuideReplacement((snapshot) => {
          if (!disposed) acceptSnapshot(snapshot);
        });
        if (disposed) {
          stop();
          return;
        }
        unlisten = stop;
        const snapshot = await getGuideSession();
        if (!disposed) acceptSnapshot(snapshot);
      } catch {
        if (!disposed) setLoadError(true);
      }
    }

    void connect();
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  return { session, loadError, acceptSnapshot };
}

export default function OverlayPage() {
  const { session, loadError, acceptSnapshot } = useGuideSession();
  const pending = useRef<number | undefined>(undefined);
  const [pendingGeneration, setPendingGeneration] = useState<number>();
  const [failedGeneration, setFailedGeneration] = useState<number>();

  async function move(direction: StepDirection) {
    if (!session || pending.current === session.generation) return;
    const targetIndex = session.stepIndex + (direction === "next" ? 1 : -1);
    if (targetIndex < 0 || targetIndex >= session.build.steps.length) return;

    const { generation } = session;
    pending.current = generation;
    setPendingGeneration(generation);
    setFailedGeneration(undefined);
    try {
      acceptSnapshot(await moveGuideStep(generation, direction));
    } catch {
      if (pending.current === generation) setFailedGeneration(generation);
    } finally {
      if (pending.current === generation) {
        pending.current = undefined;
        setPendingGeneration(undefined);
      }
    }
  }

  return (
    <main className="overlay fixed inset-0 flex flex-col gap-2 p-3">
      <header className="flex shrink-0 items-center gap-2">
        <h1
          className="text-muted m-0 min-w-0 flex-1 cursor-move truncate py-1 text-left text-sm font-medium select-none"
          onMouseDown={(event) => {
            if (event.button === 0) {
              void getCurrentWindow().startDragging().catch(console.error);
            }
          }}
        >
          {session?.build.title ?? "BuildSquire"}
        </h1>

        <button
          type="button"
          aria-label="Close overlay"
          className="control button button-icon shrink-0"
          onClick={() => {
            void getCurrentWindow().close().catch(console.error);
          }}
        >
          ×
        </button>
      </header>

      {session ? (
        <GuideStep
          session={session}
          busy={pendingGeneration === session.generation}
          failed={failedGeneration === session.generation}
          onMove={move}
        />
      ) : (
        <p role={loadError ? "alert" : "status"} className={`m-0 text-sm ${loadError ? "text-error" : "text-muted"}`}>
          {loadError
            ? "Could not load the guide. Reopen the overlay from the launcher to retry."
            : session === null ? "Import a guide from the BuildSquire launcher." : "Loading guide…"}
        </p>
      )}
    </main>
  );
}

function GuideStep({
  session,
  busy,
  failed,
  onMove,
}: {
  session: GuideSession;
  busy: boolean;
  failed: boolean;
  onMove: (direction: StepDirection) => void;
}) {
  const { build, stepIndex, generation } = session;
  const step = build.steps[stepIndex];
  const atFirstStep = stepIndex === 0;
  const atLastStep = stepIndex === build.steps.length - 1;
  const { from, to } = step.villagers;
  const villagerCount = to === undefined ? `${from}+` : from === to ? `${from}` : `${from}–${to}`;
  const actionViewport = useRef<HTMLDivElement>(null);
  const actionList = useRef<HTMLOListElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const [hasMoreActions, setHasMoreActions] = useState(false);

  useLayoutEffect(() => {
    // At a boundary, transfer focus only if it is still on the unavailable control.
    if (atFirstStep && document.activeElement === backButton.current) {
      (atLastStep ? actionViewport.current : nextButton.current)?.focus();
    } else if (atLastStep && document.activeElement === nextButton.current) {
      (atFirstStep ? actionViewport.current : backButton.current)?.focus();
    }
  }, [atFirstStep, atLastStep]);

  useLayoutEffect(() => {
    const viewport = actionViewport.current!;
    const list = actionList.current!;

    function updateOverflow() {
      const maxScroll = viewport.scrollHeight - viewport.clientHeight;
      setHasMoreActions(maxScroll > 1 && maxScroll - viewport.scrollTop > 1);
    }

    const observer = new ResizeObserver(updateOverflow);
    observer.observe(viewport);
    observer.observe(list);
    viewport.addEventListener("scroll", updateOverflow, { passive: true });
    updateOverflow();

    return () => {
      observer.disconnect();
      viewport.removeEventListener("scroll", updateOverflow);
    };
  }, [generation, step.id]);

  return (
    <>
      <h2 className="text-muted m-0 shrink-0 text-sm font-medium">
        {villagerCount} villagers
        {step.age && <span className="capitalize"> · {step.age} Age</span>}
      </h2>

      <div
        key={`${generation}-${step.id}`}
        ref={actionViewport}
        role="region"
        aria-label="Step actions"
        aria-describedby={hasMoreActions ? "more-actions" : undefined}
        tabIndex={0}
        className="overlay-actions focus-ring min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain"
      >
        <ol ref={actionList} className="m-0 list-decimal space-y-3 pr-2 pl-5 text-base/6 wrap-anywhere">
          {step.actions.map((action) => (
            <li key={action.id}>
              <span className="font-semibold">{action.description}</span>
              {action.followUps?.map((followUp, index) => (
                <p key={index} className="text-muted m-0 mt-1 text-sm/5">
                  Follow up: {followUp.description}
                </p>
              ))}
            </li>
          ))}
        </ol>
      </div>

      {failed && <p role="alert" className="text-error m-0 text-sm">Could not change steps. Try again.</p>}
      <nav aria-label="Build steps" className="border-rule grid shrink-0 grid-cols-2 gap-2 border-t pt-2">
        <div className="progress-text col-span-2 flex justify-between gap-2">
          <span aria-live="polite" aria-atomic="true">
            Step {stepIndex + 1} of {build.steps.length}
            <span className="sr-only">, {villagerCount} villagers{step.age && `, ${step.age} Age`}</span>
          </span>
          {hasMoreActions && <span id="more-actions">Scroll for more</span>}
        </div>
        {/* aria-disabled keeps keyboard focus during IPC and lets the boundary effect move it deliberately. */}
        <button
          ref={backButton}
          type="button"
          className="control button"
          aria-disabled={busy || atFirstStep}
          tabIndex={atFirstStep ? -1 : undefined}
          onClick={() => onMove("back")}
        >
          Back
        </button>
        <button
          ref={nextButton}
          type="button"
          className="control button button-primary"
          aria-disabled={busy || atLastStep}
          tabIndex={atLastStep ? -1 : undefined}
          onClick={() => onMove("next")}
        >
          Next
        </button>
      </nav>
    </>
  );
}
