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
  try {
    const parsed = (typeof value === "string" ? JSON.parse(value) : value) as Partial<ResearchPreferences>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    if ((parsed.version !== undefined && parsed.version !== 1) || typeof parsed.guidedSetupEnabled !== "boolean") return null;
    return {
      version: 1,
      guidedSetupEnabled: parsed.guidedSetupEnabled,
      interfaceFontSize: fontSizes.has(parsed.interfaceFontSize as ResearchFontSize) ? parsed.interfaceFontSize as ResearchFontSize : defaultResearchPreferences.interfaceFontSize,
      contentFontSize: fontSizes.has(parsed.contentFontSize as ResearchFontSize) ? parsed.contentFontSize as ResearchFontSize : defaultResearchPreferences.contentFontSize,
      dialogFontSize: fontSizes.has(parsed.dialogFontSize as ResearchFontSize) ? parsed.dialogFontSize as ResearchFontSize : defaultResearchPreferences.dialogFontSize,
    };
  } catch {
    return null;
  }
}

export function researchPreferencesJson(value: ResearchPreferences): Record<string, string | number | boolean> {
  return {
    version: value.version,
    guidedSetupEnabled: value.guidedSetupEnabled,
    interfaceFontSize: value.interfaceFontSize,
    contentFontSize: value.contentFontSize,
    dialogFontSize: value.dialogFontSize,
  };
}
