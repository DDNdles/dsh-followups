export type Translator = (key: string, params?: Record<string, unknown>) => string;

export interface LocaleRuntime {
  bind(namespace: string): Translator;
  register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void;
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
