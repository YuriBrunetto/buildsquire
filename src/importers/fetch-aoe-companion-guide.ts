import { invoke } from "@tauri-apps/api/core";
import { parseAoeCompanionGuide } from "./aoe-companion";

interface GuideResponse {
  sourceUrl: string;
  html: string;
}

export async function fetchAoeCompanionGuide(url: string) {
  const { sourceUrl, html } = await invoke<GuideResponse>("fetch_aoe_companion_guide", { url });
  return parseAoeCompanionGuide(html, sourceUrl);
}
