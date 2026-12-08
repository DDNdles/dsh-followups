import type { FollowUpContext } from './types.js';

export const LANGUAGE_NAMES = {
  zh: 'Simplified Chinese',
  ja: 'Japanese',
  en: 'English',
  de: 'German',
  es: 'Spanish',
  fr: 'French',
  pt: 'Portuguese',
  ru: 'Russian',
} as const;

export type FollowUpLanguage = keyof typeof LANGUAGE_NAMES;
type LatinLanguage = 'en' | 'de' | 'es' | 'fr' | 'pt';

const WORDS: Record<LatinLanguage, string> = {
  en: 'a an is are the and for this that of with would could can how what which why where your you we it should please explain show here example first then use using file error works because',
  de: 'ist sind der die das den dem des ein eine und mit für auf wie was warum welche welcher ich du sie wir man nicht hier bitte zeige erkläre zum zur zuerst danach kannst können soll sollte datei beispiel fehler schritte danke funktioniert',
  es: 'el la los las un una unos y del al para por con en que qué cuál cuáles cómo dónde también esto ese este puedes podría prueba primero después ejemplo archivo error explica pasos muestra haz ejecutar gracias funciona',
  fr: 'le la les du des un une et dans pour par avec que qui quel quelle comment pourquoi où ceci cela est sont puis ensuite vous votre peut peux explique montre exemple fichier une étape erreur voici merci fonctionne',
  pt: 'o os as um uma uns umas e do da dos das ao aos pelo pela para por com em que quê qual quais como onde também este essa isso você vocês posso pode poderia primeiro depois exemplo arquivo ficheiro erro execução explica passos mostre obrigado obrigada funciona',
};

const DISTINCTIVE: Record<LatinLanguage, RegExp> = {
  en: /^(?:the|with|which|would|explain|should|could)$/,
  de: /[äöß]|^(?:nicht|kannst|schritte|erkläre|können|danke|funktioniert)$/,
  es: /ñ|^(?:qué|cuál(?:es)?|cómo|dónde|puedes|archivo|muestra|ejemplo|gracias)$/,
  fr: /[œàèêëù]|^(?:avec|pourquoi|comment|ceci|fichier|voici|peux|étape|merci|fonctionne)$/,
  pt: /[ãõ]|^(?:você|vocês|mostre|arquivo|ficheiro|pode|primeiro|exemplo|obrigad[oa])$/,
};

const LATIN_WORDS = (Object.keys(WORDS) as LatinLanguage[]).map((language) => ({
  language,
  words: new Set(WORDS[language].split(' ')),
}));

export function languageFromLocale(locale?: string): FollowUpLanguage {
  const primary = locale?.trim().toLowerCase().split(/[-_]/, 1)[0];
  return primary && Object.hasOwn(LANGUAGE_NAMES, primary) ? primary as FollowUpLanguage : 'en';
}

function detectText(text: string, preferred: FollowUpLanguage): FollowUpLanguage | undefined {
  const prose = text.slice(0, 6000)
    .normalize('NFKC')
    .replace(/(?:```|~~~)[\s\S]*?(?:```|~~~|$)|`[^`\n]+`|https?:\/\/\S+/gi, ' ')
    .toLowerCase();
  const kana = prose.match(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length ?? 0;
  const han = prose.match(/\p{Script=Han}/gu)?.length ?? 0;
  const cyrillic = prose.match(/\p{Script=Cyrillic}/gu)?.length ?? 0;
  const latin = prose.match(/\p{Script=Latin}/gu)?.length ?? 0;

  if (cyrillic >= 3 && cyrillic >= han + kana && cyrillic >= latin / 3) return 'ru';
  if (kana >= 1 && han + kana >= 2 && han + kana >= latin / 8) return 'ja';
  if (han >= 2 && han >= latin / 8) return 'zh';

  const words = new Set(prose.match(/\p{Script=Latin}+/gu) ?? []);
  const scores = LATIN_WORDS.map(({ language, words: known }) => {
    let score = 0;
    for (const word of words) {
      if (known.has(word)) score += word.length > 2 ? 2 : 1;
      if (DISTINCTIVE[language].test(word)) score += 2;
    }
    if (language === 'es' && /[¿¡]/.test(prose)) score += 3;
    return { language, score };
  }).sort((left, right) => right.score - left.score);

  const best = scores[0].score;
  if (best < 4) return undefined;
  const leaders = scores.filter(({ score }) => score === best);
  if (leaders.length === 1) return leaders[0].language;
  return leaders.find(({ language }) => language === preferred)?.language;
}

export function detectConversationLanguage(context: FollowUpContext, uiLocale?: string): FollowUpLanguage {
  const fallback = languageFromLocale(uiLocale);
  const recent = [context.assistantText, context.userText, ...[...(context.earlierContext ?? [])].reverse().map(({ text }) => text)];
  for (const text of recent) {
    const language = text && detectText(text, fallback);
    if (language) return language;
  }
  return fallback;
}
