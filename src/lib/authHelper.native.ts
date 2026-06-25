// iOS and Android native compiler target
import auth from '@react-native-firebase/auth';

export const getNativeUid = (): string | null => {
    return auth().currentUser?.uid || null;
};