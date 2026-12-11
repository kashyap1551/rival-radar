// The settings, read from process.env when asked for. Server code and scripts only. Nothing here reads a file, and no message holds a value.

export const SETTING_NAMES = ["GROQ_API_KEY", "TAVILY_API_KEY", "ACCESS_CODE", "OPENROUTER_API_KEY", "ANTHROPIC_API_KEY"] as const;
export type SettingName = (typeof SETTING_NAMES)[number];

type Environment = Record<string, string | undefined>;

export class MissingSettingError extends Error {
  constructor(readonly setting: SettingName) {
    super(`${setting} is not set. Add it to .env.local on your computer (see .env.local.example), or to the project's settings in Vercel.`);
    this.name = "MissingSettingError";
  }
}

/** The value without surrounding spaces, or undefined when it is not set or empty. */
export function optionalSetting(name: SettingName, env: Environment = process.env): string | undefined {
  return env[name]?.trim() || undefined;
}

export function requireSetting(name: SettingName, env: Environment = process.env): string {
  const value = optionalSetting(name, env);
  if (!value) throw new MissingSettingError(name);
  return value;
}
