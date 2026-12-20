import { describe, expect, it } from "vitest";
import { formatUsd } from "./format";

describe("formatUsd", () => {
  it("formats large amounts without cents", () => {
    expect(formatUsd(1234.56)).toBe("$1,235");
  });

  it("keeps cents for small amounts", () => {
    expect(formatUsd(12.5)).toBe("$12.50");
  });
});
