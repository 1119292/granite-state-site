const { createHash, timingSafeEqual } = require("node:crypto");

function readOnlyOk(authorizationHeader, hexHash) {
  if (typeof hexHash !== "string" || !/^[a-f0-9]{64}$/i.test(hexHash)) return false;
  if (typeof authorizationHeader !== "string") return false;
  const match = /^Bearer +(\S+)$/.exec(authorizationHeader);
  if (!match) return false;
  const digest = createHash("sha256").update(match[1]).digest();
  return timingSafeEqual(digest, Buffer.from(hexHash, "hex"));
}

module.exports = { readOnlyOk };
