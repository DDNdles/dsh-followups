import { describe, expect, test } from 'vitest';
import { generateHeuristicSuggestions, heuristicCandidates } from '../src/core/heuristic.js';
import { detectConversationLanguage, languageFromLocale } from '../src/core/language.js';
import { parseFollowUpSuggestions } from '../src/core/parser.js';
import { buildFollowUpPrompt, CONTEXT_BUDGET } from '../src/core/prompt.js';
import { selectSuggestions } from '../src/core/suggestions.js';
import { MAX_SUGGESTION_LENGTH } from '../src/core/types.js';

const LANGUAGES = ['zh', 'ja', 'en', 'de', 'es', 'fr', 'pt', 'ru'] as const;
const EXAMPLES = {
  zh: { userText: '请解释一下如何检查这个文件。', assistantText: '先运行命令，再查看 config.json 的执行结果。' },
  ja: { userText: 'このファイルの使い方を教えてください。', assistantText: 'まず設定を確認し、次に結果をテストします。' },
  en: { userText: 'How can I check this file?', assistantText: 'First check the settings, then test the result.' },
  de: { userText: 'Wie kann ich diese Datei prüfen?', assistantText: 'Prüfe zuerst die Einstellungen und teste dann das Ergebnis.' },
  es: { userText: '¿Cómo puedo comprobar este archivo?', assistantText: 'Primero revisa la configuración y después comprueba el resultado.' },
  fr: { userText: 'Comment puis-je vérifier ce fichier ?', assistantText: 'Vérifiez d’abord la configuration, puis essayez le résultat.' },
  pt: { userText: 'Como posso verificar este arquivo?', assistantText: 'Primeiro confira a configuração e depois teste o resultado.' },
  ru: { userText: 'Как проверить этот файл?', assistantText: 'Сначала проверь настройки, затем проверь результат.' },
};

describe('conversation language detection', () => {
  test.each([
    ['中文', '请帮我检查这个文件，并解释下一步要怎么做。', 'zh'],
    ['日本語', 'この設定ファイルを確認して、次の手順を説明してください。', 'ja'],
    ['English', 'Please check this configuration file and explain what I should try next.', 'en'],
    ['Deutsch', 'Bitte prüfe diese Konfigurationsdatei und erkläre mir den nächsten Schritt.', 'de'],
    ['Español', '¿Puedes revisar este archivo de configuración y explicar el siguiente paso?', 'es'],
    ['Français', 'Peux-tu vérifier ce fichier de configuration et expliquer la prochaine étape ?', 'fr'],
    ['Português', 'Você pode verificar este arquivo de configuração e explicar o próximo passo?', 'pt'],
    ['Русский', 'Пожалуйста, проверь этот файл настроек и объясни следующий шаг.', 'ru'],
  ] as const)('detects %s', (_name, userText, expected) => {
    expect(detectConversationLanguage({ userText }, 'en-US')).toBe(expected);
  });

  test('prefers recent replies, ignores fenced examples, and falls back to supported UI locales', () => {
    expect(detectConversationLanguage(
      { userText: 'What does the config do?', assistantText: '日本語ではこの設定を次の手順で確認できます。' },
      'en-US',
    )).toBe('ja');
    expect(detectConversationLanguage({ userText: '```text\n日本語\n```\nOkay, got it.' }, 'de-DE')).toBe('de');
    expect(languageFromLocale('pt_BR')).toBe('pt');
    expect(languageFromLocale('xx-XX')).toBe('en');
  });
});

describe('contextual multilingual suggestions', () => {
  test.each(LANGUAGES)('%s always produces distinct, usable suggestions', (language) => {
    const suggestions = generateHeuristicSuggestions(EXAMPLES[language], language, 3);
    expect(suggestions).toHaveLength(3);
    expect(new Set(suggestions.map(({ text }) => text.toLowerCase())).size).toBe(3);
    expect(suggestions.every(({ text }) => text.trim().length >= 4 && text.length <= MAX_SUGGESTION_LENGTH)).toBe(true);
    expect(new Set(suggestions.map(({ category }) => category)).size).toBe(3);
  });

  test.each([
    ['code', 'Updated `src/host/service.ts`.', /minimal example/u],
    ['errors', 'TypeError: Cannot read property of undefined\n at load (app.js:4:9)', /diagnostic/u],
    ['diffs', '```diff\n+value = 2\n```', /why this change/u],
    ['shell', '```powershell\nnpm test\n```', /commands ran/u],
    ['steps', '1. Check the folder\n2. Build the package', /first step/u],
    ['trade-offs', 'A trade-off between startup time and memory use.', /each option/u],
    ['tables', '| Check | Status |\n| test | pass |', /action list/u],
  ] as const)('picks a contextual prompt for %s', (_kind, assistantText, expected) => {
    expect(heuristicCandidates({ assistantText }, 'en')[0]?.text).toMatch(expected);
  });

  test('mentions salient paths, code identifiers, and headings', () => {
    for (const [assistantText, entity] of [
      ['Updated `src/host/service.ts`.', 'src/host/service.ts'],
      ['```js\nfunction checkSettings() {}\n```', 'checkSettings'],
      ['## Memory budget\nEstimate the costs.', 'Memory budget'],
    ]) {
      expect(generateHeuristicSuggestions({ assistantText }, 'en').some(({ text }) => text.includes(entity))).toBe(true);
    }
  });

  test('keeps heuristic regeneration distinct from the previous prompt', () => {
    const previous = ['Walk me through the reasoning behind the main point.'];
    const suggestions = generateHeuristicSuggestions(EXAMPLES.en, 'en', 3, previous);
    expect(suggestions.map(({ text }) => text)).not.toContain(previous[0]);
  });
});

describe('compact follow-up prompts', () => {
  test('includes the user, final reply, brief history, language, guidance, and a minimum of three', () => {
    const prompt = buildFollowUpPrompt({
      language: 'fr',
      count: 0,
      userText: 'Explain `src/core/parser.ts` to me.',
      assistantText: 'Here is the implementation.',
      earlierContext: [{ role: 'user', text: 'I am using DSH.' }],
      customGuidance: 'Focus on syntax.',
    });
    expect(prompt.system).toContain('exactly 3');
    expect(prompt.system).toContain('French');
    expect(prompt.system).toContain('Focus on syntax');
    expect(prompt.system).toContain('Return only valid JSON');
    expect(prompt.system).toContain('Do not use Markdown fences or surrounding prose.');
    expect(prompt.messages[0].content[0].text).toContain('src/core/parser.ts');
    expect(prompt.messages[0].content[0].text).toContain('I am using DSH');
    expect(prompt.messages[0].content[0].text.length).toBeLessThanOrEqual(CONTEXT_BUDGET);
  });

  test('caps earlier conversation and guidance', () => {
    const prompt = buildFollowUpPrompt({
      language: 'en',
      userText: 'u'.repeat(6000),
      assistantText: 'a'.repeat(6000),
      earlierContext: [{ role: 'assistant', text: 'c'.repeat(4000) }],
      customGuidance: 'g'.repeat(1200),
    });
    expect(prompt.messages[0].content[0].text.length).toBeLessThanOrEqual(CONTEXT_BUDGET);
    expect(prompt.system.length).toBeLessThan(3000);
  });
});

describe('robust LLM response parsing', () => {
  test('parses JSON arrays and keeps valid categories', () => {
    const result = parseFollowUpSuggestions(JSON.stringify({
      suggestions: [
        { text: 'Explain the decision behind this result.', category: 'deepen' },
        { text: 'Show me a small test for this result.', category: 'verify' },
        { text: 'Give me a concrete example of this result.', category: 'expand' },
      ],
    }), EXAMPLES.en, 'en', 3);
    expect(result.source).toBe('llm');
    expect(result.suggestions.map(({ category }) => category)).toEqual(['deepen', 'verify', 'expand']);
  });

  test('parses fenced JSON and string arrays', () => {
    const fenced = parseFollowUpSuggestions(
      '```json\n{"suggestions":["Explain the first result.","Show me a test for it.","Give me an example of it."]}\n```',
      EXAMPLES.en,
      'en',
    );
    expect(fenced.source).toBe('llm');

    const list = parseFollowUpSuggestions('["Please explain this step.", "Show a test for it.", "Give one example for it."]', EXAMPLES.en, 'en');
    expect(list.suggestions).toHaveLength(3);
  });

  test('extracts valid suggestions from surrounding prose and incomplete JSON', () => {
    const result = parseFollowUpSuggestions(
      'Suggestions: {"suggestions":[{"text":"Explain this decision to me.","category":"deepen"},{"text":"Show me a small test for this.","category":"verify"},',
      EXAMPLES.en,
      'en',
    );
    expect(result.suggestions).toHaveLength(3);
    expect(result.source).toBe('hybrid');
  });

  test('parses only bullet and numbered fallback lines', () => {
    const result = parseFollowUpSuggestions(
      'Here are ideas:\n1. Explain how this decision was made.\n- Show me one concrete test.\n* Give me a practical example.',
      EXAMPLES.en,
      'en',
    );
    expect(result.source).toBe('llm');
    expect(result.suggestions).toHaveLength(3);
    expect(result.suggestions.map(({ text }) => text[0])).toEqual(['E', 'S', 'G']);
  });

  test('strips quotes, filters short and repeated text, and clips overlong suggestions', () => {
    const clipped = `Can you help me understand why this approach matters ${'with a useful detail '.repeat(12)}?`;
    const result = parseFollowUpSuggestions(JSON.stringify([
      '"Explain this decision clearly."',
      'Please explain this decision clearly.',
      'ok',
      clipped,
      'Show me a concrete test case.',
      'Give me an example I can use.',
    ]), EXAMPLES.en, 'en', 4);
    expect(result.suggestions).toHaveLength(4);
    expect(result.suggestions.every(({ text }) => text.length <= MAX_SUGGESTION_LENGTH)).toBe(true);
    expect(result.suggestions.filter(({ text }) => text.startsWith('Explain this decision clearly.'))).toHaveLength(1);
    expect(result.suggestions.some(({ text }) => text.endsWith('…'))).toBe(true);
  });

  test('pads fewer than three model suggestions with localized heuristic suggestions', () => {
    const result = parseFollowUpSuggestions('{"suggestions":[{"text":"Montre-moi un cas limite intéressant.","category":"expand"}]}', EXAMPLES.fr, 'fr', 3);
    expect(result.source).toBe('hybrid');
    expect(result.suggestions).toHaveLength(3);
    expect(result.suggestions.some(({ text }) => /Explique-moi|Quelles hypothèses/u.test(text))).toBe(true);
  });

  test('maintains at least three distinct, new suggestions when previous ideas are avoided', () => {
    const previous = ['Explain the first answer.', 'Show me one test case.', 'Give me a concrete example.'];
    const result = parseFollowUpSuggestions(JSON.stringify(previous), EXAMPLES.en, 'en', 3, previous);
    expect(result.suggestions).toHaveLength(3);
    expect(selectSuggestions(result.suggestions, 3, previous)).toHaveLength(3);
  });
});
