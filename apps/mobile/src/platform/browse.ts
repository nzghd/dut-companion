import { Linking } from 'react-native';
import * as Browser from 'expo-web-browser';
import * as Clipboard from 'expo-clipboard';
import * as Network from 'expo-network';
import { browserLauncher } from './policy';

export const launcher = browserLauncher({
  async online() {
    const n = await Network.getNetworkStateAsync();
    return n.isConnected !== false && n.isInternetReachable !== false;
  },
  async external(url) {
    await Linking.openURL(url);
  },
  async panel(url) {
    await Browser.openBrowserAsync(url, { showTitle: true, enableDefaultShareMenuItem: false });
  },
  async copy(text) {
    if (!(await Clipboard.setStringAsync(text))) throw new Error('无法复制');
  },
});
