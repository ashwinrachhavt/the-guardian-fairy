/** How her text is cut into floating pieces: whole words, grouped into short phrases when there are many. */
const MAX_PIECES = 36;

export function wordPieces(text: string): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const per = Math.max(1, Math.ceil(words.length / MAX_PIECES));
  const pieces: string[] = [];
  for (let i = 0; i < words.length; i += per) pieces.push(words.slice(i, i + per).join(' '));
  return pieces;
}
