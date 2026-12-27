import type { ViewProps } from 'react-native';
export interface StudyPageProps extends ViewProps {
  uri: string;
  onError: (event: { nativeEvent: { reason: 'password' | 'unreadable' } }) => void;
}
