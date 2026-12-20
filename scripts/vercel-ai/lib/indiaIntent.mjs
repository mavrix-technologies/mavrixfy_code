// Only accept standalone rankings. Unknown words may be artist, genre or time filters.
export function directIndiaChartCount(prompt, requestedCount) {
  const words = prompt.toLowerCase().replace(/[०-९]/g, digit => String(digit.charCodeAt(0) - 0x966))
    .replace(/[?!.।,]+$/u, "").trim().split(/\s+/u);
  const has = pattern => words.some(word => pattern.test(word));
  const region = /^(india|bharat|इंडिया|भारत)$/;
  const ranking = /^(trending|treding|tranding|top|popular|charts?|ट्रेंडिंग|टॉप)$/;
  const music = /^(songs?|tracks?|music|charts?|gaane|gane|gaana|gana|गीत|गाने|गाना|सॉन्ग|सॉन्ग्स)$/;
  const filler = /^(show|give|me|list|of|please|suggest|best|the|in|today|now|right|current|currently|ke|ka|ki|mein|mai|aaj|abhi|batao|dikhao|के|का|की|में|आज|अभी|बताओ|दिखाओ)$/;
  if (!has(region) || !has(ranking) || !has(music)) return null;
  let count;
  for (const word of words) {
    if (region.test(word) || ranking.test(word) || music.test(word) || filler.test(word)) continue;
    if (count !== undefined || !/^[1-9]\d?$/.test(word)) return null;
    count = Number(word);
  }
  return Math.min(20, count ?? (Number.isInteger(requestedCount) && requestedCount > 0 ? requestedCount : 6));
}
