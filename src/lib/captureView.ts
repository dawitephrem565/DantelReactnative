// Platform-split so Metro never bundles react-native-view-shot into web/SSR.
// Its web path pulls html2canvas (class-based, crashes Node SSR with
// "Class extends value undefined is not a constructor or null").

export async function captureViewToPng(ref: unknown): Promise<string> {
  // Lazy-require so the native module is only loaded on device.
  const { captureRef } = require('react-native-view-shot');
  return captureRef(ref, {
    format: 'png',
    quality: 1,
    result: 'tmpfile',
  });
}
