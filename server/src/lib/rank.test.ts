import { describe, it, expect } from "vitest";
import { rankBetween } from "./rank";

describe("rankBetween", () => {
  it("handles empty list", () => expect(rankBetween()).toBe(1024));
  it("appends at end", () => expect(rankBetween(2048, null)).toBe(3072));
  it("inserts at start", () => expect(rankBetween(null, 1024)).toBe(512));
  it("inserts between", () => expect(rankBetween(1024, 2048)).toBe(1536));
});
