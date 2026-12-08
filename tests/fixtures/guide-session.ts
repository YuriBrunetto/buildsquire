import type { BuildOrder } from "../../src/domain/build.types";
import type { GuideSession } from "../../src/domain/guide-session";
import { mockBuild } from "../../src/mocks/build.mock";

export function guideSession(build: BuildOrder = mockBuild, stepIndex = 0, generation = 1, revision = 1): GuideSession {
  return { build, stepIndex, generation, revision };
}
