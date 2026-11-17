import { describe, expect, it } from 'vitest';
import { echoPhrase } from '@/game/echo';

describe('the den echoes her river memory', () => {
  it('lifts a whole image ending where her clause ends', () => {
    expect(echoPhrase('Granny and I with our shoes off in the cold creek behind her house, laughing at nothing.')).toBe('the cold creek behind her house');
    expect(echoPhrase('The creek behind the house, loud after rain.')).toBe('the creek behind the house');
  });

  it('never echoes a phrase the forest may not say', () => {
    expect(echoPhrase('My granny and her garden.')).toBe('her garden');
    expect(echoPhrase('Granny, singing.')).toBeNull();
  });

  it('falls back to a short clause when no image starts with a determiner', () => {
    expect(echoPhrase('Laughing at nothing, barefoot.')).toBe('laughing at nothing');
  });

  it('has nothing to echo from an empty or wordless memory', () => {
    expect(echoPhrase('')).toBeNull();
    expect(echoPhrase('...')).toBeNull();
  });
});
