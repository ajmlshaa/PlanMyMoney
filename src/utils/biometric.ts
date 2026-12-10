import { Capacitor, registerPlugin } from '@capacitor/core';

interface BiometricLockPlugin {
  isAvailable(): Promise<{ available: boolean; status: number }>;
  authenticate(options?: { title?: string; subtitle?: string }): Promise<{ authenticated: boolean }>;
}

const BiometricLock = registerPlugin<BiometricLockPlugin>('BiometricLock');

export async function isPhoneLockAvailable(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const res = await BiometricLock.isAvailable();
    return Boolean(res.available);
  } catch {
    return false;
  }
}

export async function authenticateWithPhoneLock(
  title = 'Unlock Plan My Money',
  subtitle = 'Use fingerprint, face unlock, or your phone PIN / pattern'
): Promise<{ ok: boolean; error?: string }> {
  if (!Capacitor.isNativePlatform()) {
    return {
      ok: false,
      error: 'Phone biometric/PIN lock runs inside the Android APK.'
    };
  }
  try {
    const res = await BiometricLock.authenticate({ title, subtitle });
    return { ok: Boolean(res.authenticated) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Authentication cancelled'
    };
  }
}
