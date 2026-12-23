import assert from "node:assert/strict";
import test from "node:test";
import { roleFromSession } from "../lib/use-taxiya-role.ts";

const session = (claims) => JSON.stringify({ access_token: "h." + Buffer.from(JSON.stringify(claims)).toString("base64url") + ".s", user_id: "u" });

test("the interface follows the role in the signed-in session", () => {
  assert.equal(roleFromSession(null), "guest");
  assert.equal(roleFromSession(session({ user_metadata: { role: "driver", full_name: "Noemí Ñúñez" } })), "driver");
  assert.equal(roleFromSession(session({ user_metadata: { role: "passenger" } })), "passenger");
  assert.equal(roleFromSession("broken"), "passenger");
});
