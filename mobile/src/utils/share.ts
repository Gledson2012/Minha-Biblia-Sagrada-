import { Platform, Share } from 'react-native';

export async function shareVerseText(reference: string, text: string): Promise<void> {
  const message = `"${text}"\n— ${reference} (ACF)`;

  if (Platform.OS === 'web') {
    const nav = typeof navigator !== 'undefined' ? navigator : undefined;
    if (nav && typeof nav.share === 'function') {
      try {
        await nav.share({ title: reference, text: message });
        return;
      } catch {
        // User cancelled or web share unavailable
      }
    }
    if (nav?.clipboard && typeof nav.clipboard.writeText === 'function') {
      try {
        await nav.clipboard.writeText(message);
        return;
      } catch {
        // Ignore clipboard denial
      }
    }
    return;
  }

  await Share.share({ message });
}
