import { describe, expect, it, vi } from "vitest";
import { MissingSettingError, optionalSetting, requireSetting, SETTING_NAMES } from "@/lib/config";

describe("settings", () => {
  it("knows the five names", () => {
    expect([...SETTING_NAMES]).toEqual(["GROQ_API_KEY", "TAVILY_API_KEY", "ACCESS_CODE", "OPENROUTER_API_KEY", "ANTHROPIC_API_KEY"]);
  });

  it("reads from process.env at the time of asking, without spaces around", () => {
    expect(optionalSetting("GROQ_API_KEY")).toBeUndefined();
    vi.stubEnv("GROQ_API_KEY", "  invented-value  ");
    expect(optionalSetting("GROQ_API_KEY")).toBe("invented-value");
    expect(requireSetting("GROQ_API_KEY")).toBe("invented-value");
  });

  it.each([undefined, "", "   "])("treats %j as not set", (value) => {
    expect(optionalSetting("TAVILY_API_KEY", { TAVILY_API_KEY: value })).toBeUndefined();
  });

  it("names the missing setting and where to put it", () => {
    let caught: unknown;
    try {
      requireSetting("GROQ_API_KEY", {});
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(MissingSettingError);
    expect((caught as Error).message).toContain("GROQ_API_KEY is not set");
    expect((caught as Error).message).toContain(".env.local");
  });
});
