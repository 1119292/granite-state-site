import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readOnlyOk } from "../readonly.js";

const header = "Bearer example";
const hash = createHash("sha256").update("example").digest("hex");

for (const [name, auth, digest, expected] of [
  ["match", header, hash, true],
  ["uppercase hex", header, hash.toUpperCase(), true],
  ["wrong token", "Bearer other", hash, false],
  ["missing header", undefined, hash, false],
  ["wrong scheme", "Basic example", hash, false],
  ["missing hash", header, undefined, false],
  ["bad hash length", header, hash + "00", false],
  ["non-hex", header, "z".repeat(64), false],
]) {
  test(name, () => assert.equal(readOnlyOk(auth, digest), expected));
}
