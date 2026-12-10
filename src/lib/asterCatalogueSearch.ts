const stopWords = new Set([
  'what', 'which', 'about', 'product', 'please', 'tell', 'show', 'find', 'search', 'the', 'for', 'and',
  'strength', 'packaging', 'storage', 'shelf', 'life', 'composition', 'hai', 'batao', 'kya', 'mein',
]);

const measurement = /^(\d+(?:\.\d+)?)(mcg|mg|ml|iu|g|l|%)$/;

export function catalogueTerms(question: string): string[] {
  const normalized = question.normalize('NFKC').toLowerCase().replace(/(\d)\s+(mcg|mg|ml|iu|g|l)(?!\p{L})/gu, '$1$2');
  const words = normalized.match(/\d+(?:\.\d+)?(?:mcg|mg|ml|iu|g|l|%)(?![\p{L}\p{N}])|[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)*/gu) ?? [];
  return [...new Set(words.filter(word => word.length >= 2 && !stopWords.has(word)))].slice(0, 8);
}

export function cataloguePattern(term: string): RegExp {
  const match = term.match(measurement);
  if (match) {
    const amount = match[1].replace('.', '\\.');
    return new RegExp('(?<![\\d.])' + amount + '\\s*' + match[2] + '(?![a-z0-9])', 'i');
  }
  return new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}
