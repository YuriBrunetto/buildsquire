import { useState } from "react";
import { mockBuild } from "../../mocks/build.mock";
import { getCurrentWindow } from "@tauri-apps/api/window";

export default function OverlayPage() {
  const [stepIndex, setStepIndex] = useState(0);
  const step = mockBuild.steps[stepIndex];
  const lastIndex = mockBuild.steps.length - 1;

  return (
    <div>
      <header className="flex items-center gap-2">
        <h1
          className="m-0 flex-1 cursor-move select-none py-2"
          onMouseDown={(event) => {
            if (event.button === 0) {
              void getCurrentWindow().startDragging().catch(console.error);
            }
          }}
        >
          {mockBuild.title}
        </h1>

        <button
          type="button"
          aria-label="Close overlay"
          className="focus-visible:outline-2"
          onClick={() => {
            void getCurrentWindow().close().catch(console.error);
          }}
        >
          x
        </button>
      </header>

      <p>
        Step {stepIndex + 1} of {mockBuild.steps.length}
      </p>

      {step.actions.map((action) => (
        <div key={action.id}>
          <p>
            {step.villagers.from} - {step.villagers.to}
          </p>
          <p>{action.description}</p>
          {action.followUp ? (
            <p>Follow up: {action.followUp.description}</p>
          ) : (
            ""
          )}
        </div>
      ))}

      <div className="">
        <button
          type="button"
          disabled={stepIndex === 0}
          onClick={() => setStepIndex(Math.max(stepIndex - 1, 0))}
        >
          Previous Step
        </button>
        <button
          type="button"
          disabled={stepIndex === lastIndex}
          onClick={() => setStepIndex(Math.min(stepIndex + 1, lastIndex))}
        >
          Next Step
        </button>
      </div>
    </div>
  );
}
