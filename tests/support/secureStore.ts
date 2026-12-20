export const secureValues = new Map<string, string>();
export function resetSecureStore() {
  secureValues.clear();
}
export async function getItemAsync(key: string) {
  return secureValues.get(key) ?? null;
}
export async function setItemAsync(key: string, value: string) {
  secureValues.set(key, value);
}
export async function deleteItemAsync(key: string) {
  secureValues.delete(key);
}
