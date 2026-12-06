import { describe, expect, it } from "vitest";
import { takeBlockedAttempts } from "./setup/networkGuard";

describe("the network guard", () => {
  it("rejects a fetch without a mock and records the host only", async () => {
    await expect(fetch("https://example.com/path?secret=1")).rejects.toThrow("Network blocked in tests: fetch to example.com");
    // Taken back here, or the guard would fail this test afterwards, as it should for any other.
    expect(takeBlockedAttempts()).toEqual(["example.com"]);
  });
});
