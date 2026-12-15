import { VOCABULARY, getVocab } from '../src/content/vocabulary';
import { LESSONS } from '../src/content/curriculum';
import { GRAMMAR_TOPICS, getGrammarTopic } from '../src/content/grammar';
import { STORIES } from '../src/content/stories';
import { PRONUNCIATION_ITEMS } from '../src/content/pronunciation';
import { PLACEMENT_QUESTIONS } from '../src/content/placement';

let issues = 0;
const missingVocab = new Set<string>();
for (const l of LESSONS) for (const w of l.vocab) if (!getVocab(w)) missingVocab.add(w + ' (in ' + l.id + ')');
console.log('lessons:', LESSONS.length, 'vocab:', VOCABULARY.length, 'grammar:', GRAMMAR_TOPICS.length, 'stories:', STORIES.length, 'pron:', PRONUNCIATION_ITEMS.length, 'placementQ:', PLACEMENT_QUESTIONS.length);
console.log('missing vocab in lessons:', [...missingVocab]);
if (missingVocab.size) issues++;
const missingGrammar = LESSONS.filter(l => l.grammarSlug && !getGrammarTopic(l.grammarSlug)).map(l => l.id + ':' + l.grammarSlug);
console.log('missing grammar:', missingGrammar);
if (missingGrammar.length) issues++;
// duplicate vocab words
const seen = new Map<string, number>();
for (const v of VOCABULARY) { const k = v.word.toLowerCase(); seen.set(k, (seen.get(k) || 0) + 1); }
const dups = [...seen.entries()].filter(([, c]) => c > 1).map(([w]) => w);
console.log('duplicate vocab:', dups);
// empty fields
const emptyIpa = VOCABULARY.filter(v => !v.ipa).length;
const emptyMeaning = VOCABULARY.filter(v => !v.meaningFa).length;
const emptyExample = VOCABULARY.filter(v => !v.exampleEn || !v.exampleFa).length;
console.log('vocab empty ipa/meaning/example:', emptyIpa, emptyMeaning, emptyExample);
const badGrammar = GRAMMAR_TOPICS.filter(g => !g.questions.length || g.questions.some(q => !q.options.includes(q.answer))).map(g => g.slug);
console.log('grammar with bad answers:', badGrammar);
const badStories = STORIES.filter(s => s.questions.some(q => q.answerIndex < 0 || q.answerIndex >= q.options.length)).map(s => s.id);
console.log('bad stories:', badStories);
const badPlacement = PLACEMENT_QUESTIONS.filter(q => q.kind === 'mcq' || q.kind === 'reading' || q.kind === 'listen' ? !(q.options && q.answerIndex !== undefined && q.answerIndex < q.options.length) : false).map(q => q.id);
console.log('bad placement:', badPlacement);
const lessonsWithFewSentences = LESSONS.filter(l => !l.sentences.length).map(l => l.id);
console.log('lessons without sentences:', lessonsWithFewSentences);
console.log('issues:', issues);
