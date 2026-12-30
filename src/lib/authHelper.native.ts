// iOS and Android native compiler target
let auth: any = null;
try {
  auth = require('@react-native-firebase/auth').default;
} catch {}

export const getNativeUid = (): string | null => {
    if (!auth) return null;
    try {
      return auth().currentUser?.uid || null;
    } catch {
      return null;
    }
};