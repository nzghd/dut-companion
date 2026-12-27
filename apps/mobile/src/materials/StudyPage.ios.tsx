import { requireNativeView, requireOptionalNativeModule } from 'expo';
import type { StudyPageProps } from './pageProps';

// Expo Go has no custom card module. A null component selects the bundled image in Pdf.
function resolveStudyPage() {
  try {
    if (requireOptionalNativeModule('StudyPage')) return requireNativeView<StudyPageProps>('StudyPage');
  } catch {
    // The native registry may be unavailable in a preview runtime.
  }
  return null;
}

export const StudyPage = resolveStudyPage();
