import { useState } from "react";
import { mockBuild } from "../../mocks/build.mock";

export default function OverlayPage() {
  const [stepIndex, setStepIndex] = useState(0);
  const step = mockBuild.steps[stepIndex];
  const lastIndex = mockBuild.steps.length - 1;

  return (
    <div>
      <h1>{mockBuild.title}</h1>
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
