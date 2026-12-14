// Scout Rush steps mirror src/mocks/build.mock.ts. Keep them in sync with the fixture.
const demoBuild = {
  title: "Scout Rush",
  steps: [
    {
      villagers: { from: 3, to: 3 },
      age: "dark",
      actions: [
        { description: "Queue as many villagers at the Town Center as you can afford." },
        {
          description: "Start two houses. Assign two villagers to one and the third villager to the other.",
          followUps: ["Move the builders to sheep once their houses are done."],
        },
      ],
    },
    {
      villagers: { from: 4, to: 6 },
      age: "dark",
      actions: [{ description: "Put the next three villagers on sheep." }],
    },
    {
      villagers: { from: 7, to: 7 },
      age: "dark",
      actions: [
        {
          description: "Use villager 7 to build the first Lumber Camp.",
          followUps: ["Have the builder start chopping wood."],
        },
      ],
    },
    {
      villagers: { from: 8, to: 9 },
      age: "dark",
      actions: [{ description: "Add the next two villagers to wood." }],
    },
    {
      villagers: { from: 10, to: 10 },
      age: "dark",
      actions: [{ description: "Have villager 10 lure the closest boar back to the Town Center." }],
    },
    {
      villagers: { from: 11, to: 11 },
      age: "dark",
      actions: [{ description: "Put villager 11 on sheep or boar." }],
    },
    {
      villagers: { from: 12, to: 12 },
      age: "dark",
      actions: [
        {
          description: "Use villager 12 to put up two houses near the berry bushes.",
          followUps: ["Have the builder start gathering berries."],
        },
      ],
    },
    {
      villagers: { from: 13, to: 13 },
      age: "dark",
      actions: [
        {
          description: "Use villager 13 to place a Mill beside the berry bushes.",
          followUps: ["Have the builder join the berry gatherer."],
        },
      ],
    },
    {
      villagers: { from: 14, to: 14 },
      age: "dark",
      actions: [
        { description: "Put villager 14 on berries." },
        { description: "Pull one villager off the first boar to lure the second." },
      ],
    },
    {
      villagers: { from: 15, to: 15 },
      age: "dark",
      actions: [{ description: "Add villager 15 to berries." }],
    },
    {
      villagers: { from: 16, to: 17 },
      age: "dark",
      actions: [{ description: "Put villagers 16 and 17 on sheep or boar." }],
    },
    {
      villagers: { from: 18, to: 18 },
      age: "dark",
      actions: [
        {
          description: "Have villager 18 put up a second Lumber Camp.",
          followUps: ["Have the builder start chopping wood."],
        },
      ],
    },
    {
      villagers: { from: 19, to: 19 },
      age: "dark",
      actions: [{ description: "Add villager 19 to wood." }],
    },
    {
      villagers: { from: 20, to: 20 },
      age: "dark",
      actions: [
        { description: "Add villager 20 to wood." },
        { description: "Queue Loom at the Town Center." },
        { description: "Click up to Feudal Age at the Town Center." },
        { description: "Put up a Barracks on the way to Feudal Age." },
        { description: "Shift four sheep gatherers to wood." },
      ],
    },
    {
      villagers: { from: 20, to: 20 },
      age: "feudal",
      actions: [
        {
          description: "Put up a Stable as soon as you reach Feudal Age.",
          followUps: ["Train two or three scouts, then raid the opponent's base."],
        },
        { description: "As sheep run out, move their gatherers to farms around the Town Center or Mill." },
        { description: "Get Double-Bit Axe at a Lumber Camp." },
        { description: "Get Horse Collar at the Mill." },
      ],
    },
    {
      villagers: { from: 21, to: 28 },
      age: "feudal",
      actions: [{ description: "Have villagers 21 through 28 build farms by the Town Center or a Mill." }],
    },
  ],
};

(() => {
  const title = document.querySelector(".demo-title");
  const windowView = document.getElementById("demo-window");
  const villagers = document.getElementById("demo-villagers");
  const actions = document.getElementById("demo-actions");
  const actionList = document.getElementById("demo-action-list");
  const progress = document.getElementById("demo-progress");
  const more = document.getElementById("demo-more");
  const back = document.getElementById("demo-back");
  const next = document.getElementById("demo-next");
  const close = document.getElementById("demo-close");
  const reopen = document.getElementById("demo-reopen");

  if (!title || !windowView || !villagers || !actions || !actionList || !progress || !more || !back || !next || !close || !reopen) return;

  let stepIndex = 0;

  function villagerLabel({ from, to }) {
    if (to === undefined) return `${from}+`;
    return from === to ? `${from}` : `${from}–${to}`;
  }

  function updateOverflow() {
    const maxScroll = actions.scrollHeight - actions.clientHeight;
    more.hidden = !(maxScroll > 1 && maxScroll - actions.scrollTop > 1);
  }

  function render() {
    const step = demoBuild.steps[stepIndex];
    const atFirstStep = stepIndex === 0;
    const atLastStep = stepIndex === demoBuild.steps.length - 1;

    title.textContent = demoBuild.title;
    villagers.textContent = `${villagerLabel(step.villagers)} villagers · ${step.age[0].toUpperCase()}${step.age.slice(1)} Age`;

    actionList.replaceChildren(...step.actions.map((action) => {
      const item = document.createElement("li");
      const text = document.createElement("span");
      text.className = "demo-action-text";
      text.textContent = action.description;
      item.append(text);

      for (const followUp of action.followUps ?? []) {
        const note = document.createElement("p");
        note.className = "demo-follow-up";
        note.textContent = `Follow up: ${followUp}`;
        item.append(note);
      }

      return item;
    }));

    progress.textContent = `Step ${stepIndex + 1} of ${demoBuild.steps.length}`;
    back.setAttribute("aria-disabled", String(atFirstStep));
    back.tabIndex = atFirstStep ? -1 : 0;
    next.setAttribute("aria-disabled", String(atLastStep));
    next.tabIndex = atLastStep ? -1 : 0;

    if (atFirstStep && document.activeElement === back) {
      (atLastStep ? actions : next).focus();
    } else if (atLastStep && document.activeElement === next) {
      (atFirstStep ? actions : back).focus();
    }

    actions.scrollTop = 0;
    updateOverflow();
  }

  back.addEventListener("click", () => {
    if (stepIndex === 0) return;
    stepIndex -= 1;
    render();
  });

  next.addEventListener("click", () => {
    if (stepIndex === demoBuild.steps.length - 1) return;
    stepIndex += 1;
    render();
  });

  close.addEventListener("click", () => {
    windowView.hidden = true;
    reopen.hidden = false;
    reopen.focus();
  });

  reopen.addEventListener("click", () => {
    reopen.hidden = true;
    windowView.hidden = false;
    close.focus();
    updateOverflow();
  });

  actions.addEventListener("scroll", updateOverflow, { passive: true });
  if ("ResizeObserver" in window) {
    new ResizeObserver(updateOverflow).observe(actions);
  } else {
    window.addEventListener("resize", updateOverflow);
  }

  render();
})();
