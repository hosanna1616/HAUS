// Frame loading order: a coarse pass over the whole film first (usable almost at once on a slow line),
// then finer passes that fill the gaps.
export const FRAME_COUNT = 125;

export function loadOrder(count, minStride = 1) {
  const seen = new Set(), order = [];
  for (let stride = 16; stride >= minStride; stride = Math.floor(stride / 2)) {
    for (let i = 0; i < count; i += stride) if (!seen.has(i)) { seen.add(i); order.push(i); }
    if (!seen.has(count - 1)) { seen.add(count - 1); order.push(count - 1); }
  }
  return order;
}

export function nearestLoaded(frames, i) {
  for (let d = 0; d < frames.length; d++) {
    if (frames[i - d]) return i - d;
    if (frames[i + d]) return i + d;
  }
  return -1;
}

/** 'lite' = data saver or 2G, 'slow' = 3G, 'full' = everything else (and browsers that do not report). */
export function connectionTier(connection) {
  if (!connection) return 'full';
  if (connection.saveData || /2g/.test(connection.effectiveType || '')) return 'lite';
  return connection.effectiveType === '3g' ? 'slow' : 'full';
}
