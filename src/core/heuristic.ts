import type { FollowUpLanguage } from './language.js';
import { selectSuggestions, type SuggestionDraft } from './suggestions.js';
import { clampSuggestionCount, MAX_SUGGESTIONS, type FollowUpCategory, type FollowUpContext } from './types.js';

const SIGNALS = {
  diff: /^(?:diff --git |@@ .* @@|\+\+\+ [ab][/]|--- [ab][/])|```(?:diff|patch)\b/m,
  error: /Traceback \(most recent call last\)|\b(?:TypeError|ReferenceError|SyntaxError|[A-Z][A-Za-z]+Exception|ENOENT|EACCES)\b|^\s*at \S+ \(.+:\d+:\d+\)|(?:^|\n)\s*(?:error|fehler|erreur|erro)\s*:|\b(?:stack trace|failed with|fehler beim|falló|échec|falhou|ошибка)\b|报错|异常堆栈|エラー/imu,
  shell: /```(?:sh|bash|shell|zsh|fish|powershell|pwsh|cmd|console|terminal|bat)\b|^\s*(?:\$\s+|PS [^>]+>\s+|(?:npm|pnpm|yarn|git|docker|kubectl|pip|cargo|curl)\s+[\w-]+)/im,
  code: /(?:```|~~~)|`(?:[\w.-]+[/\\])+[\w.-]+`|\b[\w-]+\.(?:[cm]?[jt]sx?|py|rs|go|java|cs|cpp|yml|yaml|toml|json|sql|html|css|md)\b/iu,
  plan: /^(?:#{1,6}\s*)?(?:step|phase|etapa|étape|schritt|passo)\s*\d+|(?:^|\n)\s*1[.)]\s.+\n[\s\S]{0,400}?\n?\s*2[.)]\s|\b(?:implementation plan|roadmap|next steps|plan de|nächste schritte|próximos pasos|prochaines étapes|próximos passos)\b|(?<!\p{L})(?:шаг\s*\d+|план действий)(?!\p{L})|实施计划|步骤|手順|ステップ/imu,
  comparison: /\b(?:trade[ -]?offs?|pros and cons|versus|verglichen mit|comparación|comparaison|comparação|vergleich)\b|(?<!\p{L})сравнение(?!\p{L})|优缺点|权衡|对比|比較|メリット/iu,
  summary: /^\s*\|.+\|\s*$|\b(?:summary|key takeaways|zusammenfassung|resumen|résumé|resumo)\b|(?<!\p{L})итоги(?!\p{L})|总结|概要|まとめ/imu,
};

type Signal = keyof typeof SIGNALS;
type Prompt = readonly [FollowUpCategory, string];

interface LocalePrompts {
  contextual: Record<Signal, string>;
  general: readonly Prompt[];
}

const PROMPTS: Record<FollowUpLanguage, LocalePrompts> = {
  en: {
    contextual: {
      diff: 'Walk me through why this change is needed and what behavior it affects.',
      error: 'Help me narrow down the cause with the smallest diagnostic I can run.',
      shell: 'Show me how to check that these commands ran successfully.',
      code: 'Show me a minimal example that exercises this implementation.',
      plan: 'Break the first step into a task I can start now.',
      comparison: 'Show me when each option would be the better choice for my case.',
      summary: 'Turn these findings into a short action list for me.',
    },
    general: [
      ['deepen', 'Walk me through the reasoning behind the main point.'],
      ['verify', 'What assumptions should I check before relying on this?'],
      ['expand', 'Show me how this applies to a situation similar to mine.'],
      ['next', 'What should I try first if I want to put this into practice?'],
      ['expand', 'Give me a counterexample where this approach would break down.'],
      ['deepen', 'Which detail is most likely to change the outcome for me?'],
      ['verify', 'Help me check this with a small, repeatable experiment.'],
      ['next', 'Give me a way to measure whether my first attempt worked.'],
      ['expand', 'How should I adapt this when I have less time or fewer resources?'],
      ['deepen', 'What background do I need to understand the harder parts?'],
      ['verify', 'What warning signs would tell me I need to revisit my choice?'],
      ['next', 'What information should I gather before deciding how to proceed?'],
      ['expand', 'Can you show me a simpler version I can learn from?'],
      ['verify', 'Which result can I cross-check against an independent source?'],
      ['next', 'Help me set a clear stopping point for my first pass.'],
    ],
  },
  zh: {
    contextual: {
      diff: '帮我梳理这次修改的原因，以及它会影响哪些行为。',
      error: '帮我设计一个最小的排查步骤，先缩小报错原因的范围。',
      shell: '我运行这些命令之后，怎么确认它们执行成功了？',
      code: '给我一个能验证这段实现的最小示例。',
      plan: '把第一步拆成一件我现在就能开始做的事。',
      comparison: '结合我的情况，哪些条件会让我倾向其中一个方案？',
      summary: '帮我把这些结论整理成几项可以执行的行动。',
    },
    general: [
      ['deepen', '帮我理清最重要的结论是怎么推出来的。'],
      ['verify', '采用这个结论前，我应该确认哪些假设？'],
      ['expand', '给我一个和我的情况相近的实际例子。'],
      ['next', '如果我现在想动手，第一件事该做什么？'],
      ['expand', '举个这个做法会失效的反例给我看看。'],
      ['deepen', '哪个细节最可能改变我的结果？'],
      ['verify', '帮我设计一个可以重复做的小实验来验证。'],
      ['next', '我怎么判断第一次尝试是否达到了目标？'],
      ['expand', '如果时间或资源有限，我该怎么调整这个做法？'],
      ['deepen', '理解里面比较难的部分，我需要补哪些基础？'],
      ['verify', '出现哪些信号时，我应该重新考虑自己的选择？'],
      ['next', '决定下一步之前，我还应该收集哪些信息？'],
      ['expand', '给我一个更简单的版本，让我能先练手。'],
      ['verify', '哪些结论我可以用独立来源交叉核对？'],
      ['next', '帮我定一个明确的第一阶段完成标准。'],
    ],
  },
  ja: {
    contextual: {
      diff: 'この変更が必要な理由と、私が確認すべき影響範囲を教えてください。',
      error: '原因を絞り込むために、私が最初に試せる確認手順を教えてください。',
      shell: 'これらのコマンドが正常に実行されたか、どう確認すればよいですか？',
      code: 'この実装の動作を試せる最小限の例を見せてください。',
      plan: '最初の手順を、今すぐ取りかかれる作業に分解してください。',
      comparison: '私の状況では、どの条件でどちらの選択肢が有利になりますか？',
      summary: 'この結論を、私が実行できる短い作業リストにまとめてください。',
    },
    general: [
      ['deepen', '主な結論に至った理由を順に説明してください。'],
      ['verify', 'この結論を使う前に、どの前提を確認すべきですか？'],
      ['expand', '私の状況に近い具体例を見せてください。'],
      ['next', '実践するなら、私は何から始めればよいですか？'],
      ['expand', 'この方法がうまくいかない反例を挙げてください。'],
      ['deepen', '私の結果を最も左右するのはどの要素ですか？'],
      ['verify', '私が繰り返し試せる小さな実験を考えてください。'],
      ['next', '最初の試みが成功したと、どう判断すればよいですか？'],
      ['expand', '時間や予算が限られていたら、私はどう工夫できますか？'],
      ['deepen', '難しい部分を理解するために、何を学んでおくべきですか？'],
      ['verify', 'どんな兆候があれば、選択を見直すべきですか？'],
      ['next', '次の判断をする前に、私は何を調べるべきですか？'],
      ['expand', '練習に使えるもっと簡単な例を見せてください。'],
      ['verify', '別の資料と照らし合わせて確認できる点はどこですか？'],
      ['next', '最初の作業をどこまで進めれば十分か、一緒に決めてください。'],
    ],
  },
  de: {
    contextual: {
      diff: 'Erkläre mir, warum diese Änderung nötig ist und welches Verhalten sie beeinflusst.',
      error: 'Hilf mir, die Ursache mit einer kleinen Diagnose einzugrenzen.',
      shell: 'Woran erkenne ich, ob diese Befehle erfolgreich ausgeführt wurden?',
      code: 'Zeige mir ein minimales Beispiel, mit dem ich die Implementierung ausprobieren kann.',
      plan: 'Teile den ersten Schritt in eine Aufgabe auf, die ich sofort angehen kann.',
      comparison: 'Unter welchen Bedingungen ist welche Option für meinen Fall besser?',
      summary: 'Leite aus den Ergebnissen eine kurze Liste konkreter Aufgaben für mich ab.',
    },
    general: [
      ['deepen', 'Erkläre mir, wie du zur wichtigsten Schlussfolgerung kommst.'],
      ['verify', 'Welche Annahmen sollte ich prüfen, bevor ich mich darauf verlasse?'],
      ['expand', 'Zeige mir ein konkretes Beispiel, das meiner Situation ähnelt.'],
      ['next', 'Womit sollte ich anfangen, wenn ich das umsetzen möchte?'],
      ['expand', 'Gib mir ein Gegenbeispiel, bei dem dieser Ansatz scheitert.'],
      ['deepen', 'Welches Detail hat den größten Einfluss auf mein Ergebnis?'],
      ['verify', 'Entwirf für mich ein kleines, wiederholbares Experiment.'],
      ['next', 'Wie kann ich messen, ob mein erster Versuch erfolgreich war?'],
      ['expand', 'Wie kann ich den Ansatz bei knapper Zeit oder wenig Budget anpassen?'],
      ['deepen', 'Welches Vorwissen brauche ich für die schwierigeren Teile?'],
      ['verify', 'Bei welchen Warnzeichen sollte ich meine Entscheidung überdenken?'],
      ['next', 'Welche Informationen sollte ich vor der nächsten Entscheidung sammeln?'],
      ['expand', 'Zeige mir eine einfachere Variante zum Üben.'],
      ['verify', 'Welche Ergebnisse kann ich mit einer unabhängigen Quelle abgleichen?'],
      ['next', 'Hilf mir, ein klares Ziel für den ersten Durchlauf festzulegen.'],
    ],
  },
  es: {
    contextual: {
      diff: 'Explícame por qué hace falta este cambio y qué comportamiento afecta.',
      error: 'Ayúdame a acotar la causa con la comprobación más sencilla que pueda hacer.',
      shell: '¿Cómo compruebo que estos comandos se ejecutaron correctamente?',
      code: 'Muéstrame un ejemplo mínimo para probar esta implementación.',
      plan: 'Convierte el primer paso en una tarea que pueda empezar ahora.',
      comparison: '¿Cuándo me conviene elegir cada opción en mi caso?',
      summary: 'Convierte estas conclusiones en una lista breve de tareas para mí.',
    },
    general: [
      ['deepen', 'Explícame cómo se llega a la conclusión principal.'],
      ['verify', '¿Qué supuestos debo comprobar antes de confiar en esto?'],
      ['expand', 'Muéstrame un ejemplo concreto parecido a mi situación.'],
      ['next', '¿Por dónde empiezo si quiero ponerlo en práctica?'],
      ['expand', 'Dame un contraejemplo en el que falle este enfoque.'],
      ['deepen', '¿Qué detalle puede cambiar más mi resultado?'],
      ['verify', 'Ayúdame a diseñar un experimento pequeño y repetible.'],
      ['next', '¿Cómo puedo medir si funcionó mi primer intento?'],
      ['expand', '¿Cómo adapto este método si tengo poco tiempo o presupuesto?'],
      ['deepen', '¿Qué necesito saber para entender las partes más difíciles?'],
      ['verify', '¿Qué señales me indicarían que debo reconsiderar mi decisión?'],
      ['next', '¿Qué información conviene reunir antes de decidir el siguiente paso?'],
      ['expand', 'Enséñame una versión más sencilla con la que pueda practicar.'],
      ['verify', '¿Qué resultados puedo contrastar con una fuente independiente?'],
      ['next', 'Ayúdame a definir un criterio para dar por terminado mi primer intento.'],
    ],
  },
  fr: {
    contextual: {
      diff: 'Explique-moi pourquoi ce changement est nécessaire et ce qu’il modifie.',
      error: 'Aide-moi à isoler la cause avec le test le plus simple que je puisse faire.',
      shell: 'Comment puis-je vérifier que ces commandes ont réussi ?',
      code: 'Montre-moi un exemple minimal pour tester cette implémentation.',
      plan: 'Transforme la première étape en une tâche que je peux commencer tout de suite.',
      comparison: 'Dans mon cas, à quelles conditions chaque option est-elle préférable ?',
      summary: 'Déduis de ces résultats une courte liste de tâches pour moi.',
    },
    general: [
      ['deepen', 'Explique-moi le raisonnement qui mène à la conclusion principale.'],
      ['verify', 'Quelles hypothèses dois-je vérifier avant de m’appuyer dessus ?'],
      ['expand', 'Montre-moi un exemple concret qui ressemble à ma situation.'],
      ['next', 'Par quoi puis-je commencer pour mettre cela en pratique ?'],
      ['expand', 'Donne-moi un contre-exemple où cette méthode échoue.'],
      ['deepen', 'Quel détail risque le plus de changer mon résultat ?'],
      ['verify', 'Aide-moi à concevoir une petite expérience reproductible.'],
      ['next', 'Comment puis-je mesurer la réussite de mon premier essai ?'],
      ['expand', 'Comment adapter cette méthode si j’ai peu de temps ou de moyens ?'],
      ['deepen', 'Quelles bases me faut-il pour comprendre les parties difficiles ?'],
      ['verify', 'Quels signaux devraient m’inciter à revoir ma décision ?'],
      ['next', 'Quelles informations dois-je recueillir avant de choisir la suite ?'],
      ['expand', 'Propose-moi une version plus simple pour m’entraîner.'],
      ['verify', 'Quels résultats puis-je recouper avec une source indépendante ?'],
      ['next', 'Aide-moi à définir un critère pour terminer mon premier essai.'],
    ],
  },
  pt: {
    contextual: {
      diff: 'Mostre por que essa alteração é necessária e o que ela afeta no meu caso.',
      error: 'Ajude-me a isolar a causa com a verificação mais simples que eu possa fazer.',
      shell: 'Como posso confirmar que os comandos foram executados com sucesso?',
      code: 'Mostre-me um exemplo mínimo para testar essa implementação.',
      plan: 'Transforme o primeiro passo em uma tarefa que eu possa começar agora.',
      comparison: 'Em quais condições cada opção faz mais sentido para mim?',
      summary: 'Transforme essas conclusões em uma lista curta de ações para mim.',
    },
    general: [
      ['deepen', 'Explique como se chega à conclusão principal.'],
      ['verify', 'Quais premissas devo conferir antes de confiar nisso?'],
      ['expand', 'Mostre-me um exemplo concreto parecido com a minha situação.'],
      ['next', 'Por onde começo se quiser colocar isso em prática?'],
      ['expand', 'Dê-me um contraexemplo em que essa abordagem falha.'],
      ['deepen', 'Qual detalhe tem mais chance de mudar o meu resultado?'],
      ['verify', 'Ajude-me a planejar um experimento pequeno e repetível.'],
      ['next', 'Como posso medir se a minha primeira tentativa deu certo?'],
      ['expand', 'Como adapto esse método se tiver pouco tempo ou orçamento?'],
      ['deepen', 'Que conhecimentos preciso ter para entender as partes mais difíceis?'],
      ['verify', 'Quais sinais indicariam que eu deveria rever a minha decisão?'],
      ['next', 'Que informações devo reunir antes de decidir o próximo passo?'],
      ['expand', 'Mostre-me uma versão mais simples com a qual eu possa praticar.'],
      ['verify', 'Quais resultados posso conferir com uma fonte independente?'],
      ['next', 'Ajude-me a definir quando a minha primeira tentativa estará concluída.'],
    ],
  },
  ru: {
    contextual: {
      diff: 'Объясни, зачем нужно это изменение и на что оно повлияет в моём случае.',
      error: 'Помоги мне сузить круг причин с помощью простой диагностики.',
      shell: 'Как мне убедиться, что эти команды выполнились успешно?',
      code: 'Покажи мне минимальный пример для проверки этой реализации.',
      plan: 'Разбей первый шаг так, чтобы я мог сразу взяться за конкретную задачу.',
      comparison: 'При каких условиях мне стоит выбрать каждый из вариантов?',
      summary: 'Составь для меня короткий список действий по этим выводам.',
    },
    general: [
      ['deepen', 'Объясни мне, как ты пришёл к главному выводу.'],
      ['verify', 'Какие предположения мне стоит проверить, прежде чем на это полагаться?'],
      ['expand', 'Покажи мне конкретный пример, похожий на мою ситуацию.'],
      ['next', 'С чего мне начать, чтобы применить это на практике?'],
      ['expand', 'Приведи контрпример, в котором этот подход не сработает.'],
      ['deepen', 'Какая деталь может сильнее всего изменить мой результат?'],
      ['verify', 'Помоги мне придумать небольшой воспроизводимый эксперимент.'],
      ['next', 'Как мне понять, удалась ли первая попытка?'],
      ['expand', 'Как мне адаптировать этот подход при нехватке времени или средств?'],
      ['deepen', 'Что мне нужно знать, чтобы понять самые сложные части?'],
      ['verify', 'Какие признаки подскажут мне, что решение стоит пересмотреть?'],
      ['next', 'Что мне нужно узнать, прежде чем выбирать следующий шаг?'],
      ['expand', 'Покажи мне более простой вариант, на котором можно потренироваться.'],
      ['verify', 'Какие результаты я могу сверить с независимым источником?'],
      ['next', 'Помоги мне определить, когда можно закончить первую попытку.'],
    ],
  },
};

const ENTITY_PROMPTS: Record<FollowUpLanguage, (entity: string) => string> = {
  en: (entity) => `What should I pay particular attention to when working with ${entity}?`,
  zh: (entity) => `处理 ${entity} 时，我要特别留意哪些细节？`,
  ja: (entity) => `${entity} を扱うとき、どんな点に注意すればよいですか？`,
  de: (entity) => `Worauf sollte ich bei ${entity} besonders achten?`,
  es: (entity) => `¿En qué detalles debo fijarme al trabajar con ${entity}?`,
  fr: (entity) => `À quoi dois-je faire particulièrement attention avec ${entity} ?`,
  pt: (entity) => `A que detalhes devo prestar atenção ao trabalhar com ${entity}?`,
  ru: (entity) => `На что мне обратить особое внимание при работе с ${entity}?`,
};

const SIGNAL_CATEGORIES: Record<Signal, FollowUpCategory> = {
  diff: 'deepen',
  error: 'verify',
  shell: 'verify',
  code: 'expand',
  plan: 'next',
  comparison: 'expand',
  summary: 'next',
};

const NEXT_AFTER_SIGNAL: Record<Signal, FollowUpCategory> = {
  diff: 'verify',
  error: 'next',
  shell: 'next',
  code: 'verify',
  plan: 'verify',
  comparison: 'verify',
  summary: 'expand',
};

function salientEntity(text: string, language: FollowUpLanguage): string | undefined {
  const path = /\b(?:[\w@.-]+[/\\])*[\w-]+\.(?:[cm]?[jt]sx?|py|rs|go|java|cs|cpp|yml|yaml|toml|json|sql|html|css|md)\b/iu.exec(text)?.[0];
  const symbol = /(?<!`)`([\p{L}_$][\p{L}\d_$.:-]{2,42}(?:\(\))?)`(?!`)/u.exec(text)?.[1]
    ?? /\b(?:function|class|interface|def|fn|struct)\s+([A-Za-z_$][\w$]{2,42})\s*[(<{:]/.exec(text)?.[1];
  const heading = /^#{1,6}[ \t]+([^\n#]{3,64})$/m.exec(text)?.[1]?.trim();
  const entity = path ?? symbol ?? heading;
  if (!entity || entity.length > 64) return undefined;
  return language === 'ja' || language === 'zh' ? `「${entity}」` : `“${entity}”`;
}

export function heuristicCandidates(context: FollowUpContext, language: FollowUpLanguage): SuggestionDraft[] {
  const reply = context.assistantText?.slice(0, 6000) ?? '';
  const user = context.userText?.slice(0, 1600) ?? '';
  const text = `${reply}\n${user}`;
  const signal = (Object.keys(SIGNALS) as Signal[]).find((kind) => SIGNALS[kind].test(reply))
    ?? (Object.keys(SIGNALS) as Signal[]).find((kind) => SIGNALS[kind].test(user));
  const localized = PROMPTS[language];
  const entity = salientEntity(text, language);
  const drafts: SuggestionDraft[] = [];
  if (signal) drafts.push({ text: localized.contextual[signal], category: SIGNAL_CATEGORIES[signal] });
  if (entity) drafts.push({ text: ENTITY_PROMPTS[language](entity), category: signal === 'diff' ? 'verify' : 'deepen' });
  const complementary = signal && localized.general.find(([category]) => category === NEXT_AFTER_SIGNAL[signal]);
  const general = complementary ? [complementary, ...localized.general] : localized.general;
  for (const [category, prompt] of general) {
    if (!drafts.some((draft) => draft.category === category)) drafts.push({ text: prompt, category });
  }
  return [...drafts, ...localized.general.map(([category, prompt]) => ({ text: prompt, category }))];
}

export function generateHeuristicSuggestions(
  context: FollowUpContext,
  language: FollowUpLanguage,
  count?: number,
  avoid: readonly string[] = [],
) {
  return fillWithHeuristics([], context, language, clampSuggestionCount(count), avoid.slice(0, MAX_SUGGESTIONS));
}

export function fillWithHeuristics(
  preferred: readonly SuggestionDraft[],
  context: FollowUpContext,
  language: FollowUpLanguage,
  count: number,
  avoid: readonly string[],
) {
  const candidates = heuristicCandidates(context, language);
  const fresh = selectSuggestions([...preferred, ...candidates], count, avoid);
  // Keep fresh prompts first even if an avoid-list rules out too many candidates.
  return fresh.length === count ? fresh : selectSuggestions([...fresh, ...candidates], count);
}
