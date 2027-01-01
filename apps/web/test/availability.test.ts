import { describe,expect,it } from "vitest";
import { availabilityCopy,blocksSubmission } from "../lib/availability";

describe("availability hints",()=>{
  it("keeps recovery and stale inventory usable",()=>{
    for(const state of ["available","unknown","degraded"] as const) expect(blocksSubmission(state)).toBe(false);
    for(const state of ["planned","paused","unavailable"] as const) expect(blocksSubmission(state)).toBe(true);
  });
  it("provides all nine locales",()=>{
    expect(Object.keys(availabilityCopy)).toHaveLength(9);
    for(const messages of Object.values(availabilityCopy)) expect(messages[3]).toContain("120");
  });
});
