/**
 * The words around the keepsake page. Written by Claude at the author's request (2026-11-17) and still drafts:
 * the author approves or replaces each one. Her memories and the forest's replies are not here, they are hers.
 */
export type KeepsakeText = { status: 'draft' | 'approved'; text: string };

export const KEEPSAKE_TITLE: KeepsakeText = { status: 'draft', text: 'What you kept' };
export const KEEPSAKE_LINE: KeepsakeText = { status: 'draft', text: 'The words you gave the forest, and what it said back.' };
export const KEEPSAKE_OPEN: KeepsakeText = { status: 'draft', text: 'Open the keepsake page' };
export const KEEPSAKE_OFFER: KeepsakeText = { status: 'draft', text: 'Keep your memories' };
export const KEEPSAKE_SAVE: KeepsakeText = { status: 'draft', text: 'Save as PDF' };
export const KEEPSAKE_BACK: KeepsakeText = { status: 'draft', text: 'Back' };
