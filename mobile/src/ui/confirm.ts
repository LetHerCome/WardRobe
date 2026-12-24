import { Alert } from 'react-native';

type Question = { title: string; text: string; yes: string; no: string; danger?: boolean };

export const confirm = ({ title, text, yes, no, danger }: Question) =>
  new Promise<boolean>((resolve) =>
    Alert.alert(title, text, [
      { text: no, style: 'cancel', onPress: () => resolve(false) },
      { text: yes, style: danger ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) }),
  );
