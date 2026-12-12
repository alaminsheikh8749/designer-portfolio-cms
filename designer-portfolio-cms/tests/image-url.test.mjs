import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cssImageValue,
  driveFileId,
  isGoogleDriveUrl,
  normalizeImageUrl,
  validateImageUrl,
} from "../src/lib/image-url.ts";

const FILE_ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz123456";
const DIRECT = `https://drive.usercontent.google.com/download?id=${FILE_ID}&export=view&authuser=0`;

test("extracts file ID from every supported Google Drive format", () => {
  const samples = [
    `https://drive.google.com/file/d/${FILE_ID}/view`,
    `https://drive.google.com/file/d/${FILE_ID}/view?usp=sharing`,
    `https://drive.google.com/open?id=${FILE_ID}`,
    `https://drive.google.com/uc?id=${FILE_ID}`,
    `https://drive.google.com/uc?export=view&id=${FILE_ID}`,
    `//drive.google.com/file/d/${FILE_ID}/view`,
  ];
  for (const sample of samples) {
    assert.equal(driveFileId(sample), FILE_ID, sample);
    assert.equal(isGoogleDriveUrl(sample), true, sample);
    assert.equal(normalizeImageUrl(sample), DIRECT, sample);
  }
});

test("normalisation is idempotent", () => {
  assert.equal(normalizeImageUrl(DIRECT), DIRECT);
});

test("preserves non-Drive URLs and local upload paths byte-for-byte", () => {
  const samples = [
    "/uploads/demo/project-lumen-brand.png",
    "./uploads/profile/portrait.png",
    "https://images.example.com/hero.webp?width=800&x=1",
    "data:image/png;base64,iVBORw0KGgo=",
    "",
    "   ",
  ];
  for (const sample of samples) {
    assert.equal(normalizeImageUrl(sample), sample.trim(), sample);
  }
});

test("does not pretend a Drive folder link is an image file", () => {
  const folder = "https://drive.google.com/drive/folders/1AbCdEfFolderId";
  assert.equal(driveFileId(folder), null);
  assert.equal(normalizeImageUrl(folder), folder);
  assert.match(validateImageUrl(folder), /no file ID/);
});

test("validation accepts legacy values and flags malformed ones", () => {
  assert.equal(validateImageUrl("/uploads/demo/og-image.png"), null);
  assert.equal(validateImageUrl("data:image/webp;base64,AAAA"), null);
  assert.equal(validateImageUrl("https://example.com/a.jpg"), null);
  assert.equal(validateImageUrl(`https://drive.google.com/file/d/${FILE_ID}/view`), null);
  assert.equal(validateImageUrl(""), null);
  assert.match(validateImageUrl("not a url"), /http\(s\)/);
});

test("CSS background values are escaped and normalised", () => {
  assert.equal(cssImageValue(""), null);
  assert.equal(cssImageValue(`/uploads/demo/a.png`), 'url("/uploads/demo/a.png")');
  assert.equal(cssImageValue(`https://drive.google.com/open?id=${FILE_ID}`), `url("${DIRECT}")`);
  assert.equal(cssImageValue('/uploads/a"b.png'), 'url("/uploads/a%22b.png")');
});
