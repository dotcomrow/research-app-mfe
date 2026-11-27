export type ResearchFontSize = "standard" | "large" | "extra-large";

export const USER_PREFERENCES_OPEN_EVENT = "suncoast:user-preferences:open";

export type ResearchPreferences = {
  version: 1;
  guidedSetupEnabled: boolean;
  interfaceFontSize: ResearchFontSize;
  contentFontSize: ResearchFontSize;
  dialogFontSize: ResearchFontSize;
};

export const defaultResearchPreferences: ResearchPreferences = {
  version: 1,
  guidedSetupEnabled: true,
  interfaceFontSize: "standard",
  contentFontSize: "standard",
  dialogFontSize: "standard",
};

const fontSizes = new Set<ResearchFontSize>(["standard", "large", "extra-large"]);

export function parseResearchPreferences(value: unknown): ResearchPreferences | null {
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value) as Partial<ResearchPreferences>;
    if (parsed.version !== 1 || typeof parsed.guidedSetupEnabled !== "boolean") return null;
    if (!fontSizes.has(parsed.interfaceFontSize as ResearchFontSize)) return null;
    if (!fontSizes.has(parsed.contentFontSize as ResearchFontSize)) return null;
    if (!fontSizes.has(parsed.dialogFontSize as ResearchFontSize)) return null;
    return parsed as ResearchPreferences;
  } catch {
    return null;
  }
}
