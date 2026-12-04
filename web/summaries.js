/* Picks complete sentences from stored news and filing text.

   This is Haley's sentence picker (from her Streamlit app, `summarize`),
   rewritten in JavaScript. It copies whole sentences from the source; it never
   writes new text or new facts. It also marks sentences that use causal wording
   ("due to", "driven by" ...), so the page can label them as the source's own
   wording rather than a conclusion of the dashboard (QA finding F3). */
(function (root) {

  // Phrases that say one thing caused another. A qualifier word may sit in the
  // middle ("due primarily to", "driven largely by"), so those are allowed too.
  const QUALIFIER = '(?:(?:primarily|mainly|largely|partly|partially|in part|principally|mostly)\\s+)?';
  const CAUSAL_WORDS = new RegExp('\\b(caused|causes|causing|because of|due ' + QUALIFIER + 'to|drove|driven ' + QUALIFIER +
    'by|led to|leading to|thanks to|as a result of|attributable to|resulting from|in response to|' +
    'fu?ell?ed by|triggered by|sparked by|on the back of|weighed on|' +
    // Added after QA Run 2 (R2-F5). "amid" is left out on purpose: it means "during", not "because of"
    'in the wake of|on the heels of|spurred by|prompted by|boosted by|hit by|pressured by|propelled by|lifted by|' +
    'weighed down|sent (?:the )?(?:shares|stock))\\b', 'i');

  // Sentences that are boilerplate rather than information
  const SKIP = /forward.looking|following table|incorporated by reference|read in conjunction|no obligation/i;

  /* Split text into candidate sentences of a readable length. */
  function candidateSentences(text) {
    const sentences = [];
    const paragraphs = String(text || '').split(/\n\s*\n/);
    paragraphs.forEach(function (paragraph) {
      const flat = paragraph.replace(/\s+/g, ' ').trim();
      flat.split(/(?<=[.!?])\s+(?=[A-Z])/).forEach(function (raw) {
        const sentence = raw.replace(/^[-•\s]+/, '');
        const wordCount = sentence.split(/\s+/).length;
        if (wordCount < 12 || wordCount > 65) return;
        if (!/[.!?]$/.test(sentence)) return;
        if (SKIP.test(sentence)) return;
        sentences.push(sentence);
      });
    });
    return sentences;
  }

  /* A higher score means the sentence carries more business information. */
  function score(sentence) {
    let points = (sentence.match(/revenue|sales|margin|cash|demand|tariff|risk|growth|regulat|earnings|shares|stock/gi) || []).length;
    if (/increased|decreased|announced|raised|repurchased|rallied|declined/i.test(sentence)) points += 2;
    if (/\$|billion|million|\d%/.test(sentence)) points += 1;
    if (/historically|seasonal holiday/i.test(sentence)) points -= 3;
    return points;
  }

  /* Words of four letters or more, used to skip near-duplicate sentences. */
  function wordSet(sentence) {
    return new Set((sentence.toLowerCase().match(/[a-z]{4,}/g) || []));
  }

  function tooSimilar(words, earlier) {
    let shared = 0;
    words.forEach(function (word) { if (earlier.has(word)) shared += 1; });
    const combined = new Set([...words, ...earlier]).size;
    return shared / Math.max(1, combined) > 0.45;
  }

  /* Return up to `count` sentences, best first: [{ text, sourceWording }]. */
  function pickSentences(text, count) {
    const ranked = candidateSentences(text).map(function (sentence) {
      return { sentence: sentence, points: score(sentence) };
    });
    // Highest score first; equal scores keep their original order
    ranked.sort(function (a, b) { return b.points - a.points; });

    const chosen = [];
    const seen = [];
    for (const item of ranked) {
      const words = wordSet(item.sentence);
      if (seen.some(function (earlier) { return tooSimilar(words, earlier); })) continue;
      chosen.push({ text: item.sentence, sourceWording: CAUSAL_WORDS.test(item.sentence) });
      seen.push(words);
      if (chosen.length === count) break;
    }
    return chosen;
  }

  /* True when a sentence uses causal wording (used for labels in the brief too). */
  function isSourceWording(sentence) {
    return CAUSAL_WORDS.test(sentence || '');
  }

  root.pickSentences = pickSentences;
  root.isSourceWording = isSourceWording;
})(typeof window === 'undefined' ? globalThis : window);
