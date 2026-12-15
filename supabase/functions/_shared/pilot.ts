export const PILOT_MODEL = "openai/gpt-oss-20b:free";
export function pilotConfig(read: (name: string) => string | undefined) {
  if (read("GLANCE_AI_PROVIDER") !== "openrouter" ||
      read("GLANCE_AI_ENABLED") !== "true" ||
      read("GLANCE_OPENROUTER_ENABLED") !== "true") return null;
  const model = read("OPENROUTER_MODEL");
  const key = read("OPENROUTER_API_KEY")?.trim();
  if (!key || model !== PILOT_MODEL) return null;
  return {key, model};
}
