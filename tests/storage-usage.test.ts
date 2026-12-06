import assert from "node:assert/strict";
import test from "node:test";
import { formatStorageBytes, storagePercent, storageTone } from "../src/storage-usage";

test("storage values remain compact and readable", () => {
  assert.equal(formatStorageBytes(0), "0 B");
  assert.equal(formatStorageBytes(1536), "1.50 KB");
  assert.equal(formatStorageBytes(5 * 1024 * 1024 * 1024), "5.00 GB");
});

test("storage percentage and tones clamp safely", () => {
  assert.equal(storagePercent(125, 100), 100);
  assert.equal(storagePercent(-1, 100), 0);
  assert.equal(storageTone(79.9), "ok");
  assert.equal(storageTone(80), "warning");
  assert.equal(storageTone(100), "limit");
});
