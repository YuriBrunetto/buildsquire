// Pin the release assets here so the homepage matches the published releases.
const releases = {
  macos: {
    href: "https://github.com/YuriBrunetto/buildsquire/releases/download/v0.1.0/BuildSquire_0.1.0_aarch64.dmg",
    label: "Download for Apple Silicon",
    meta: "v0.1.0 · macOS · Apple Silicon (.dmg)",
  },
  windows: {
    href: "https://github.com/YuriBrunetto/buildsquire/releases/download/v0.1.0-windows.1/BuildSquire_0.1.0_x64-setup.exe",
    label: "Download Windows test build",
    meta: "v0.1.0-windows.1 · Windows · x64 (.exe) · Experimental",
  },
  other: {
    href: "https://github.com/YuriBrunetto/buildsquire/releases",
    label: "See available builds",
    meta: "macOS (Apple Silicon) · Windows (experimental x64)",
  },
};

function detectOS() {
  const platform = (navigator.userAgentData?.platform || navigator.platform || "").toLowerCase();
  const userAgent = navigator.userAgent || "";

  if (platform.startsWith("win") || (!platform && /windows/i.test(userAgent))) return "windows";

  if (platform === "macintel" || platform === "macppc" || platform === "macos") {
    // iPadOS reports MacIntel, but the Mac build does not run on iPad.
    const isIPad = platform !== "macos" && navigator.maxTouchPoints > 1;
    return isIPad ? "other" : "macos";
  }

  if (!platform && /mac os x/i.test(userAgent)) return "macos";

  return "other";
}

(() => {
  const os = detectOS();
  const release = releases[os];

  document.documentElement.dataset.os = os;

  for (const link of document.querySelectorAll("[data-download]")) {
    link.href = release.href;
  }

  for (const label of document.querySelectorAll("[data-download-label]")) {
    label.textContent = release.label;
  }

  for (const meta of document.querySelectorAll("[data-release-meta]")) {
    meta.textContent = release.meta;
  }

  for (const note of document.querySelectorAll("[data-release-note]")) {
    note.hidden = note.dataset.releaseNote !== os;
  }
})();
