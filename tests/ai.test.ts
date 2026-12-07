import assert from "node:assert/strict";
import { test } from "node:test";
import { allowedCommands } from "../packages/ai/src/index";

test("drops unknown AI commands", () => {
  assert.deepEqual(allowedCommands(["GET_SYSTEM_INFO", "nmap", "ISOLATE_ENDPOINT", "rm -rf"]), [
    "GET_SYSTEM_INFO",
    "ISOLATE_ENDPOINT",
  ]);
});

test("ignores non-arrays", () => {
  assert.deepEqual(allowedCommands("GET_SYSTEM_INFO"), []);
});
