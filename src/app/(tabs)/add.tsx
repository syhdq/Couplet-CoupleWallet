import { Redirect } from 'expo-router';

// Tab "+" tidak punya layar sendiri: tombolnya membuka modal /quick-add.
export default function AddPlaceholder() {
  return <Redirect href="/quick-add" />;
}
