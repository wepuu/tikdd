import { describe, expect, it } from "vitest";
import { flushAfterValidation } from "../src/validated-stream";

describe("Content-Length response completion", () => {
  it("streams early chunks and withholds the last bytes until the audit completes", async () => {
    const events: string[] = [];
    async function* source() {
      yield Buffer.from("a");
      yield Buffer.from("b");
      await Promise.resolve();
      events.push("audit");
    }
    for await (const chunk of flushAfterValidation(source())) events.push(chunk.toString());
    expect(events).toEqual(["a","audit","b"]);
  });

  it("never completes a file after a failed length check", async () => {
    async function* source() {
      yield Buffer.from("partial");
      throw new Error("length mismatch");
    }
    await expect(flushAfterValidation(source()).next()).rejects.toThrow("length mismatch");
  });
});
