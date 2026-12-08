import { useCallback, useSyncExternalStore } from 'react';

export type Translator = (key: string, params?: Record<string, unknown>) => string;

export interface LocaleRuntime {
  getSnapshot(): { active: string; revision: number };
  subscribe(listener: () => void): () => void;
  bind(namespace: string): Translator;
  register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void;
}

const fallbackLocale = () => (typeof document === 'undefined' ? '' : document.documentElement.lang) || 'en';
const unsubscribe = () => undefined;

export function useUiLocale(locale?: LocaleRuntime): string {
  const subscribe = useCallback((listener: () => void) => locale?.subscribe(listener) ?? unsubscribe, [locale]);
  const getSnapshot = useCallback(() => locale?.getSnapshot() ?? fallbackLocale(), [locale]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, fallbackLocale);
  return typeof snapshot === 'string' ? snapshot : snapshot.active;
}

export function flattenDictionary(value: Record<string, unknown>, prefix = ''): Record<string, string> {
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, entry]) => {
      const name = prefix ? `${prefix}.${key}` : key;
      return typeof entry === 'string'
        ? [[name, entry]]
        : Object.entries(flattenDictionary(entry as Record<string, unknown>, name));
    }),
  );
}
