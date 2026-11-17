import { describe, expect, it } from 'vitest';
import { PLACE_TEXT } from '@/content/places';
import { SITES } from '@/engine/world/valley/layout';
import { initialState, type StoryState } from '@/game/story/state';
import { aliveAt, knownPlaces, MAP_PLACES, placeAt, valleyDrawing, valleyLook } from '@/game/valleyMap';

const at = (patch: Partial<StoryState>): StoryState => ({ ...initialState('forest'), ...patch });

describe('the valley map', () => {
  it('names every place it draws', () => {
    for (const place of MAP_PLACES) expect(PLACE_TEXT[place.id].name.length).toBeGreaterThan(0);
  });

  it('shows only what the story has reached, and never the den before she has tracked him there', () => {
    expect([...knownPlaces(at({}))]).toEqual(['trailhead', 'riverBend']);
    expect(knownPlaces(at({ chapter: 'grove' })).has('glassGrove')).toBe(true);
    expect(knownPlaces(at({ chapter: 'grove' })).has('meadow')).toBe(false);
    const tracking = knownPlaces(at({ chapter: 'keeper', keeperBeat: 'tracking' }));
    expect(tracking.has('falls')).toBe(true);
    expect(tracking.has('den')).toBe(false);
    expect(knownPlaces(at({ chapter: 'keeper', keeperBeat: 'atDen' })).has('den')).toBe(true);
    expect(knownPlaces(at({ chapter: 'end' })).size).toBe(MAP_PLACES.length);
  });

  it('is alive everywhere in the illusion and after the release, and only inside healed rings between', () => {
    const far = [SITES.meadow.x, SITES.meadow.z] as const;
    expect(aliveAt(valleyLook(at({})), ...far)).toBe(true);
    const revealed = valleyLook(at({ riverBeat: 'hollowRevealed' }));
    expect(aliveAt(revealed, SITES.riverBend.x, SITES.riverBend.z)).toBe(false);
    expect(revealed.flowing).toBe(false);
    const grove = valleyLook(at({ chapter: 'grove', riverBeat: 'transformed' }));
    expect(aliveAt(grove, SITES.riverBend.x, SITES.riverBend.z)).toBe(true);
    expect(aliveAt(grove, ...far)).toBe(false);
    expect(grove.flowing).toBe(true);
    expect(aliveAt(valleyLook(at({ chapter: 'dawn' })), ...far)).toBe(true);
  });

  it('knows which place she is standing in', () => {
    expect(placeAt(SITES.meadow.x + 2, SITES.meadow.z)?.id).toBe('meadow');
    expect(placeAt(SITES.meadow.x + 60, SITES.meadow.z)).toBeNull();
  });

  it('draws the creek from the trailhead up past the falls, with the forest on it', () => {
    const d = valleyDrawing();
    expect(d.creek[0]![1]).toBeGreaterThan(d.creek.at(-1)![1]);
    expect(d.trees.length).toBeGreaterThan(300);
  });
});
