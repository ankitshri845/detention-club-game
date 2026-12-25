/**
 * Stage 3 Ambient Event Templates with 4 activity tiers, room eligibility,
 * cooldowns, and branching non-deterministic outcomes.
 */
export const EVENT_TIERS = {
  NORMAL: 'normal',
  SOCIAL: 'social',
  MISCHIEF: 'mischief',
  MAJOR: 'major'
};

export const EVENT_TEMPLATES = [
  {
    id: 'unexpected_visitor',
    title: 'Unexpected Visitor',
    tier: EVENT_TIERS.SOCIAL,
    rooms: ['classroom_1a', 'classroom_1b'],
    cooldownMin: 5.0,
    durationSec: 8.5,
    minStudents: 2,
    outcomes: [
      { id: 'awkward_smile', weight: 22, actorLine: 'Oops... wrong classroom!', reactLine: 'Haha, nice try!' },
      { id: 'smirk', weight: 18, actorLine: 'Just checking on you guys.', reactLine: 'Acting cool won’t save you.' },
      { id: 'classmates_laugh', weight: 20, actorLine: 'Wait, this isn’t my room?!', reactLine: 'Hahaha! Classic!' },
      { id: 'someone_asks', weight: 18, actorLine: 'Looking for someone?', reactLine: 'Uh, never mind, heading out!' },
      { id: 'small_argument', weight: 12, actorLine: 'Hey, you’re in the wrong room!', reactLine: 'Relax, I’m leaving!' },
      { id: 'nobody_notices', weight: 10, actorLine: '...Guess nobody noticed me.', reactLine: null }
    ],
    playerReactions: [
      'Haha, wrong room!',
      'Play it cool, nobody saw!',
      'Better head back before Mr. Henderson spots you.'
    ]
  },
  {
    id: 'dropped_books',
    title: 'Dropped Books',
    tier: EVENT_TIERS.SOCIAL,
    rooms: ['classroom_1a', 'classroom_1b', 'corridor_main'],
    cooldownMin: 4.0,
    durationSec: 7.0,
    minStudents: 2,
    outcomes: [
      { id: 'helps_pick_up', weight: 45, actorLine: 'Whoa—my notes!', reactLine: 'Here, I got these for you.' },
      { id: 'laughs_teases', weight: 30, actorLine: 'Ugh, everything fell!', reactLine: 'Smooth move, butterfingers!' },
      { id: 'ignores', weight: 25, actorLine: 'Great, my pages are everywhere...', reactLine: null }
    ],
    playerReactions: [
      'Here, let me grab that notebook.',
      'Haha, watch your step!',
      'Rough morning, huh?'
    ]
  },
  {
    id: 'hallway_bump',
    title: 'Hallway Bump',
    tier: EVENT_TIERS.MISCHIEF,
    rooms: ['corridor_main', 'cafeteria'],
    cooldownMin: 4.5,
    durationSec: 7.5,
    minStudents: 2,
    outcomes: [
      { id: 'quick_apology', weight: 35, actorLine: 'Oh, my bad!', reactLine: 'No worries, all good.' },
      { id: 'grumpy_glare', weight: 28, actorLine: 'Watch where you’re going!', reactLine: 'You walked into me!' },
      { id: 'sarcastic_tease', weight: 22, actorLine: 'Nice shoulder check.', reactLine: 'Didn’t see you there, champ.' },
      { id: 'brief_shove', weight: 15, actorLine: 'Hey! Back off!', reactLine: 'Whoa, chill out!', useShove: true }
    ],
    playerReactions: [
      'Easy, guys—save it for gym!',
      'Whoa, watch the trays!',
      'Keep it moving before Mr. Henderson sees.'
    ]
  },
  {
    id: 'lunch_share_gossip',
    title: 'Snack & Gossip',
    tier: EVENT_TIERS.NORMAL,
    rooms: ['corridor_main', 'cafeteria', 'classroom_1a', 'classroom_1b'],
    cooldownMin: 3.5,
    durationSec: 8.0,
    minStudents: 2,
    outcomes: [
      { id: 'share_snack', weight: 50, actorLine: 'Want half of this pretzel?', reactLine: 'Best thing I heard all day!' },
      { id: 'whisper_gossip', weight: 50, actorLine: 'Guess who nearly got detention...', reactLine: 'No way! Tell me everything!' }
    ],
    playerReactions: [
      'Ooh, what’s the latest?',
      'Save a bite for me!',
      'Haha, sounds like a normal Tuesday.'
    ]
  },
  {
    id: 'late_arrival',
    title: 'Late Arrival',
    tier: EVENT_TIERS.SOCIAL,
    rooms: ['classroom_1a', 'classroom_1b'],
    cooldownMin: 5.5,
    durationSec: 8.0,
    minStudents: 2,
    outcomes: [
      { id: 'teacher_lecture', weight: 40, actorLine: 'Sorry I’m late!', reactLine: 'Take your seat quietly, please.' },
      { id: 'teacher_ignores', weight: 30, actorLine: 'Made it... barely.', reactLine: null },
      { id: 'classmate_joke', weight: 30, actorLine: 'Did I miss anything?', reactLine: 'Just a whole pop quiz. Kidding!' }
    ],
    playerReactions: [
      'Just in time!',
      'Nice entrance.',
      'Shh, slide into a desk!'
    ]
  }
];
