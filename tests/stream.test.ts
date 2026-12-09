import { test } from "node:test";
import assert from "node:assert/strict";
import { isStreamUrl, streamPlatform } from "../src/lib/stream";

test("stream links", () => {
  assert.ok(isStreamUrl("https://www.youtube.com/live/abc"));
  assert.ok(!isStreamUrl("http://www.youtube.com/live/abc"), "https only");
  assert.ok(!isStreamUrl("javascript:alert(1)"));
  assert.ok(!isStreamUrl("not a url"));
  assert.equal(streamPlatform("https://youtu.be/x").key, "youtube");
  assert.equal(streamPlatform("https://m.youtube.com/watch?v=x").key, "youtube");
  assert.equal(streamPlatform("https://www.facebook.com/rmu/videos/1").key, "facebook");
  assert.equal(streamPlatform("https://fb.watch/x").key, "facebook");
  assert.equal(streamPlatform("https://www.tiktok.com/@rmu/live").key, "tiktok");
  assert.equal(streamPlatform("https://notyoutube.com/x").key, "other", "look-alike hosts are not YouTube");
});
