import { Alert, Linking, Platform } from 'react-native';
import * as StoreReview from 'expo-store-review';
import VersionCheck from 'react-native-version-check';

/**
 * Check if there is an update available on the Play Store or App Store.
 * Prompts the user to update if a newer version is found.
 */
export const checkForUpdate = async () => {
  try {
    const updateNeeded = await VersionCheck.needUpdate();
    if (updateNeeded && updateNeeded.isNeeded) {
      Alert.alert(
        'Update Available',
        `A new version of the app is released. Please update to version ${updateNeeded.latestVersion}.`,
        [
          { text: 'Later', style: 'cancel' },
          {
            text: 'Update Now',
            onPress: () => {
              Linking.openURL(updateNeeded.storeUrl).catch((err) =>
                console.error('An error occurred trying to open the store URL:', err)
              );
            },
          },
        ],
        { cancelable: false }
      );
    }
  } catch (error) {
    console.error('Error checking for updates:', error);
  }
};

/**
 * Prompt the user for an app review using Expo's Store Review API.
 */
export const triggerAppReview = async () => {
  try {
    if (await StoreReview.hasAction()) {
      await StoreReview.requestReview();
    } else {
      console.log('Store review action is not available on this device/platform.');
    }
  } catch (error) {
    console.error('Error triggering app review:', error);
  }
};
