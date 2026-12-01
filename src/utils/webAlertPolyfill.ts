import { Alert, Platform, type AlertButton } from 'react-native';

let installed = false;

/**
 * Provides a functional Alert.alert fallback on Expo Web, where react-native-web's
 * built-in Alert.alert is a no-op. Leaves native platforms and Jest unchanged.
 */
export function installWebAlertPolyfill(): void {
  if (installed || Platform.OS !== 'web' || typeof window === 'undefined') {
    return;
  }

  Alert.alert = (
    title: string,
    message?: string,
    buttons?: AlertButton[],
  ) => {
    const body = message ? `${title}\n\n${message}` : title;

    if (!buttons || buttons.length <= 1) {
      window.alert(body);
      buttons?.[0]?.onPress?.();
      return;
    }

    const cancelButton = buttons.find((button) => button.style === 'cancel');
    const confirmButton =
      buttons.find((button) => button.style !== 'cancel') ??
      buttons[buttons.length - 1];

    const confirmed = window.confirm(body);
    if (confirmed) {
      confirmButton?.onPress?.();
    } else {
      cancelButton?.onPress?.();
    }
  };

  installed = true;
}
