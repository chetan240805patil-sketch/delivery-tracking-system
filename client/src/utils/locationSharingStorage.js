// Stores per-order sharing preference for this browser tab session.
const storagePrefix = 'delivery-tracking.location-sharing.';

export function readLocationSharingPreference(orderId) {
  try {
    return window.sessionStorage.getItem(`${storagePrefix}${orderId}`) === 'true';
  } catch {
    return false;
  }
}

export function writeLocationSharingPreference(orderId, enabled) {
  try {
    const key = `${storagePrefix}${orderId}`;
    if (enabled) window.sessionStorage.setItem(key, 'true');
    else window.sessionStorage.removeItem(key);
  } catch {
    return false;
  }
  return true;
}

export function clearLocationSharingPreferences() {
  try {
    const keys = [];
    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index);
      if (key?.startsWith(storagePrefix)) keys.push(key);
    }
    keys.forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    return false;
  }
  return true;
}
