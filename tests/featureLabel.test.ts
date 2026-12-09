import { describe, expect, it } from "vitest";
import { featureLabel } from "@/lib/brief/featureLabel";

// RR-35: one function says how a feature's name is shown. The stored name is kept as it was read.
describe("featureLabel", () => {
  it("shows a name in sentence case", () => {
    expect(featureLabel("call recording")).toBe("Call recording");
    expect(featureLabel("  deal boards ")).toBe("Deal boards");
  });

  it("writes the short names of things in capitals", () => {
    expect(featureLabel("crm integration")).toBe("CRM integration");
    expect(featureLabel("sso and api access")).toBe("SSO and API access");
  });

  it("keeps a capital the name already has, and only raises the first letter", () => {
    expect(featureLabel("Zoom integration")).toBe("Zoom integration");
    expect(featureLabel("iOS app")).toBe("IOS app");
    expect(featureLabel("slack Connect")).toBe("Slack Connect");
  });

  it("leaves an empty name alone, and a word that only contains a short name", () => {
    expect(featureLabel("")).toBe("");
    expect(featureLabel("apiary tools")).toBe("Apiary tools");
  });
});
