// One rule for "what happened to every discovered catalogue image", shared by the
// cache script (which records it) and the regression check (which verifies it).

export function normalizedImageUrl(url) {
  try {
    return new URL(url).href;
  } catch {
    return url;
  }
}

export function discoveredCatalogImages(catalogEvents = []) {
  return catalogEvents
    .filter((event) => event.image_discovered_at && /^https?:\/\//i.test(String(event.original_image_url || event.image_url || '')))
    .map((event) => ({ event, url: String(event.original_image_url || event.image_url) }));
}

// Accepted: cached, failed with a reason, or deferred by the CURRENT run's cap.
// Anything else, including a deferral left over from an earlier run, is unrecorded.
export function isImageRecorded(url, manifest = {}) {
  return [url, normalizedImageUrl(url)].some((key) => {
    if (manifest.images?.[key]) return true;
    const failure = manifest.failures?.[key];
    if (!failure?.reason) return false;
    return failure.failure_kind !== 'deferred' || failure.deferred_at === manifest.generated_at;
  });
}
