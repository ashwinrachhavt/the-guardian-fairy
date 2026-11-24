/**
 * The one line at the top of the screen that says what to do next in the valley, so she is never left wondering.
 * Written by Claude (2026-11-17) after the author stood at the trailhead with no idea what to do. Drafts: the
 * author approves or rewrites each one.
 */
export const OBJECTIVES = {
  status: 'approved' as const,
  /** the arrival (DECISIONS E18): the chickadee hops ahead down the trail; the small joys are prompts only, never asked for */
  arriving: 'Follow the chickadee down to the creek',
  pickBloom: 'Pick a rhododendron bloom',
  lookUp: 'Look up into the trees',
  /** the first trial (DECISIONS E17): the river's words lie on stones along the bank */
  stones: (placed: number, total: number) => `Bring the river its lost words · ${placed} of ${total}`,
  liftStone: (word: string) => `Pick up “${word}”`,
  setStone: (word: string) => `Set “${word}” in the river`,
  /** a word set out of the verse's order: it stays in her hand */
  notYetStone: (word: string) => `The river is not ready for “${word}” yet. Listen to where its song breaks off.`,
  /** after two words out of order: the right stone on the bank glows */
  stoneGlows: 'A stone on the bank is glowing. That word comes next.',
  toTheWater: 'Kneel by the still water',
  pages: (found: number, total: number) => `Find the pages from Granny’s book · ${found} of ${total}`,
  /** the second trial (DECISIONS E17): the glass trees ask, and she answers with something from the grove's floor */
  listenTree: 'Listen to the glass tree',
  liftObject: (thing: string) => `Pick up the ${thing}`,
  offerObject: (thing: string) => `Offer the ${thing}`,
  /** only the deer kept to the meadow; the others wandered when their voices went (the hunt, 2026-11-23) */
  listen: 'Listen to the deer in the meadow. The others have wandered',
  /** the third trial (SCOPE_PLAN §4): she catches a wandering voice by hand and sends it home on an ember orb */
  catchVoice: 'Catch the wandering voice',
  hearAnimal: (animal: string) => `Listen to the ${animal}`,
  carrying: (owner: string) => `Find the ${owner} and send its voice home: aim at it and click`,
  /** every voice is home and the animals have gone back to the meadow ahead of her */
  meadowHome: 'Go back to the meadow',
  /** E at an animal while she holds a voice: it will not go by hand */
  sendByOrb: 'A voice will not go by hand. Aim at the one it belongs to and click to send it on an ember orb.',
  meadowCatchHint: 'The deer in the meadow holds a voice that is not its own. Go to it and catch the voice.',
  meadowSendHint: 'Hold Q to listen: a thread runs from where each voice was toward its home.',
  /** Chapter 4 (SCOPE_PLAN §4): his trail shows only to one who listens; dark stretches want light; the den is a cave behind the falls, its floor a ledge she rises to */
  tracking: 'Follow his trail up the valley',
  listenForTrail: 'His trail is there for one who listens. Hold Q.',
  trackingHint: 'Hold Q and look for the glow of his tracks. The next sign is near.',
  darkStretch: 'Too dark to see his trail here. Light it with a bolt from your staff.',
  toTheKeeper: 'His cave is behind the falling water. Jump, then hold Space to rise to it',
  ledgeHint: 'The cave’s floor is above you, behind the water. Jump, and keep holding Space to rise.',
  sitWithKeeper: 'Sit with the keeper',
  jars: (open: number, total: number) => `Break the jars with bolts from your staff · ${open} of ${total}`,
  jarsHint: 'Aim at the jars around him and click to break them open.',
  dawn: 'Walk down to the creek',
  /** when she walks up against the mist that hides the chapters ahead */
  mist: 'The way ahead is lost in mist. Something nearer is waiting to be remembered.',
};
