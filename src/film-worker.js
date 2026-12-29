/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Unpacks the film's pictures away from the page, so scrolling never waits for one */
self.onmessage = async ({ data: { id, blobs } }) => {
  try {
    const bitmaps = await Promise.all(blobs.map((blob) => (blob ? createImageBitmap(blob) : null)));
    self.postMessage({ id, bitmaps }, bitmaps.filter(Boolean));
  } catch {
    self.postMessage({ id, bitmaps: null });
  }
};
