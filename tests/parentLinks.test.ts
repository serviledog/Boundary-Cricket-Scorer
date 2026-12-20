import { test } from "node:test";
import assert from "node:assert/strict";
import jsQR from "jsqr";
import { qrPath, parentMatchLink } from "../src/parentLinks";

test("parent QR codes decode to the exact stable website, short and legacy match links", () => {
  for (const url of [
    "https://boundary-cricket-scorer.web.app",
    "https://boundary-cricket-scorer.web.app/code/bc-live",
    "https://boundary-cricket-scorer.web.app/school/sch-abcdefgh",
    "https://boundary-cricket-scorer.web.app/scorer/scr-bcdefghj",
    parentMatchLink("https://boundary-cricket-scorer.web.app/", {
      id: "public-match-123456789",
      shortCode: "abcdefgh12",
    }),
    parentMatchLink("https://boundary-cricket-scorer.web.app", {
      id: "public-match-123456789",
    }),
  ]) {
    const qr = qrPath(url),
      scale = 6,
      width = qr.size * scale;
    const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
    for (const match of qr.path.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
      const x = Number(match[1]),
        y = Number(match[2]);
      assert.ok(x >= 4 && y >= 4 && x < qr.size - 4 && y < qr.size - 4);
      for (let dy = 0; dy < scale; dy++)
        for (let dx = 0; dx < scale; dx++) {
          const offset = ((y * scale + dy) * width + x * scale + dx) * 4;
          pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = 0;
        }
    }
    assert.equal(jsQR(pixels, width, width)?.data, url);
  }
});
