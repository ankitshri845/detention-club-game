/**
 * Stage 2 NPC Roster (5 students + 1 teacher) with distinct personalities,
 * body scales, outfit palettes, schedules, favorite spots, and dialogue lines.
 */
export const NPC_CONFIGS = [
  {
    id: 'npc_rocco',
    name: 'Rocco',
    role: 'student',
    homeRoomId: 'classroom_1a',
    startRoomId: 'corridor_main',
    x: 455,
    y: 120,
    facing: 'right',
    style: 'confident',
    bravery: 0.9,
    snitch: 0.05,
    curiosity: 0.4,
    sociability: 0.75,
    widthScale: 1.08,
    heightScale: 1.04,
    palette: {
      hair: '#26201d',
      shirt: '#dceefb',
      pants: '#243447'
    },
    favoriteSpots: [
      { roomId: 'corridor_main', x: 455, y: 74, tag: 'lockers' },
      { roomId: 'corridor_main', x: 645, y: 180, tag: 'bench' },
      { roomId: 'classroom_1a', x: 1025, y: 268, tag: 'back_desk' }
    ],
    // Repeating 40-minute school cycle (mod 40): 0-22 class, 22-40 break
    schedule: [
      { startMod: 0, endMod: 22, roomId: 'classroom_1a', x: 1025, y: 268, activity: 'hanging_back' },
      { startMod: 22, endMod: 40, roomId: 'corridor_main', x: 455, y: 74, activity: 'locker_hangout' }
    ],
    chatLines: [
      "Don't sweat detention. Just act like you own the hall.",
      'Coach wants me at practice, not stuck in 1-A.',
      'You see anyone messing near locker #07?'
    ],
    pairLines: [
      'Did you see that play yesterday?',
      'No way, nobody beats our squad.',
      'Keep it cool, D’Souza is patrolling.'
    ]
  },
  {
    id: 'npc_monty',
    name: 'Monty',
    role: 'student',
    homeRoomId: 'classroom_1a',
    startRoomId: 'classroom_1a',
    x: 755,
    y: 266,
    facing: 'front',
    style: 'lazy',
    bravery: 0.45,
    snitch: 0.15,
    curiosity: 0.35,
    sociability: 0.8,
    widthScale: 1.04,
    heightScale: 0.99,
    palette: {
      hair: '#5c3b24',
      shirt: '#faf0d7',
      pants: '#3b3b42'
    },
    favoriteSpots: [
      { roomId: 'classroom_1a', x: 755, y: 266, tag: 'desk' },
      { roomId: 'classroom_1a', x: 485, y: 266, tag: 'desk' },
      { roomId: 'corridor_main', x: 645, y: 265, tag: 'bench' }
    ],
    schedule: [
      { startMod: 0, endMod: 25, roomId: 'classroom_1a', x: 755, y: 266, activity: 'dozing' },
      { startMod: 25, endMod: 40, roomId: 'corridor_main', x: 645, y: 265, activity: 'lounging' }
    ],
    chatLines: [
      'Five more minutes... wait, is it lunch yet?',
      'I brought snacks, but I forgot which locker.',
      'You look way too awake for 8 AM.'
    ],
    pairLines: [
      'Tell me class is almost over...',
      'Haha, classic!',
      'Wait, did the bell ring or am I dreaming?'
    ]
  },
  {
    id: 'npc_toby',
    name: 'Toby',
    role: 'student',
    homeRoomId: 'classroom_1a',
    startRoomId: 'classroom_1a',
    x: 490,
    y: 158,
    facing: 'front',
    style: 'nervous',
    bravery: 0.25,
    snitch: 0.65,
    curiosity: 0.7,
    sociability: 0.45,
    widthScale: 0.95,
    heightScale: 0.97,
    palette: {
      hair: '#7a4928',
      shirt: '#e1f0e5',
      pants: '#354252'
    },
    favoriteSpots: [
      { roomId: 'classroom_1a', x: 490, y: 158, tag: 'front_desk' },
      { roomId: 'classroom_1a', x: 540, y: 56, tag: 'chalkboard' },
      { roomId: 'corridor_main', x: 835, y: 68, tag: 'notice_board' }
    ],
    schedule: [
      { startMod: 0, endMod: 24, roomId: 'classroom_1a', x: 490, y: 158, activity: 'studying' },
      { startMod: 24, endMod: 40, roomId: 'corridor_main', x: 835, y: 68, activity: 'checking_notices' }
    ],
    chatLines: [
      'Oh! Uh—hi! Did you finish the reading?',
      'Please don’t get us both in trouble...',
      'I think the CCTV camera in the hall actually works!'
    ],
    pairLines: [
      'Wait, is there a pop quiz today?!',
      'I hope nobody notices we’re talking...',
      'Did you hear that?'
    ]
  },
  {
    id: 'npc_rhea',
    name: 'Rhea',
    role: 'student',
    homeRoomId: 'classroom_1a',
    startRoomId: 'classroom_1a',
    x: 755,
    y: 158,
    facing: 'left',
    style: 'shy',
    bravery: 0.35,
    snitch: 0.4,
    curiosity: 0.6,
    sociability: 0.35,
    widthScale: 0.93,
    heightScale: 0.94,
    palette: {
      hair: '#2d2638',
      shirt: '#ece6f8',
      pants: '#2b304a'
    },
    favoriteSpots: [
      { roomId: 'classroom_1a', x: 755, y: 158, tag: 'quiet_desk' },
      { roomId: 'classroom_1a', x: 118, y: 68, tag: 'bookshelf' },
      { roomId: 'corridor_main', x: 993, y: 74, tag: 'fountain' }
    ],
    schedule: [
      { startMod: 0, endMod: 26, roomId: 'classroom_1a', x: 755, y: 158, activity: 'reading' },
      { startMod: 26, endMod: 40, roomId: 'corridor_main', x: 993, y: 74, activity: 'quiet_break' }
    ],
    chatLines: [
      'Oh, hey... I was just finishing my notes.',
      'It’s nice by the window when nobody is shouting.',
      'Sorry, I’m a bit busy studying.'
    ],
    pairLines: [
      'I really like this chapter...',
      'Mm-hmm, I think so too.',
      'Let’s keep our voices down.'
    ]
  },
  {
    id: 'npc_maya',
    name: 'Maya',
    role: 'student',
    homeRoomId: 'classroom_1a',
    startRoomId: 'corridor_main',
    x: 825,
    y: 145,
    facing: 'left',
    style: 'playful',
    bravery: 0.65,
    snitch: 0.25,
    curiosity: 0.85,
    sociability: 0.95,
    widthScale: 0.96,
    heightScale: 0.98,
    palette: {
      hair: '#6b3522',
      shirt: '#fcf5d4',
      pants: '#2b3442'
    },
    favoriteSpots: [
      { roomId: 'corridor_main', x: 825, y: 145, tag: 'gossip_spot' },
      { roomId: 'corridor_main', x: 1280, y: 120, tag: 'east_lockers' },
      { roomId: 'classroom_1a', x: 1025, y: 158, tag: 'desk' }
    ],
    schedule: [
      { startMod: 0, endMod: 20, roomId: 'corridor_main', x: 825, y: 145, activity: 'gossiping' },
      { startMod: 20, endMod: 40, roomId: 'classroom_1a', x: 1025, y: 158, activity: 'chatting' }
    ],
    chatLines: [
      'Spill it! Did you hear who got detention yesterday?',
      'Classroom 1-B is totally locked down for a pop quiz!',
      'Catch you by the lockers later!'
    ],
    pairLines: [
      'Wait—no way! Tell me everything!',
      'Haha, you’re kidding me!',
      'I heard the same thing this morning!'
    ]
  },
  {
    id: 'npc_dsouza',
    name: "Mr. D'Souza",
    role: 'teacher',
    homeRoomId: 'classroom_1a',
    startRoomId: 'classroom_1a',
    x: 215,
    y: 120,
    facing: 'right',
    style: 'confident',
    bravery: 0.85,
    snitch: 1.0,
    curiosity: 0.8,
    sociability: 0.55,
    widthScale: 1.05,
    heightScale: 1.07,
    palette: {
      hair: '#4b5563',
      shirt: '#f5efe0',
      pants: '#262423'
    },
    favoriteSpots: [
      { roomId: 'classroom_1a', x: 215, y: 120, tag: 'podium' },
      { roomId: 'corridor_main', x: 680, y: 110, tag: 'hall_patrol' },
      { roomId: 'corridor_main', x: 1420, y: 110, tag: 'east_patrol' }
    ],
    schedule: [
      { startMod: 0, endMod: 22, roomId: 'classroom_1a', x: 215, y: 120, activity: 'teaching' },
      { startMod: 22, endMod: 40, roomId: 'corridor_main', x: 1050, y: 115, activity: 'hall_patrol' }
    ],
    chatLines: [
      'Walk, don’t run, Alex. I’m keeping an eye on this hall.',
      'Detention Club is not a social hour.',
      'Keep your tie straight and stay out of trouble.'
    ],
    pairLines: [
      'Settle down and get to your assigned room.',
      'Everything in order here?',
      'Keep moving along, please.'
    ]
  }
];
