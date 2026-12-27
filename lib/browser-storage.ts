// Some privacy settings throw when the property itself is read, before a
// draft store can handle a failed getItem or setItem.
export function browserStorage(): Storage | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
