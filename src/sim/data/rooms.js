/**
 * Stage 4 Connected School Rooms:
 * - classroom_1a  <-> corridor_main
 * - classroom_1b  <-> corridor_main
 * - cafeteria     <-> corridor_main (double doors on far right of corridor_main)
 */
export const ROOMS = {
  classroom_1a: {
    id: 'classroom_1a',
    name: 'Classroom 1-A',
    type: 'classroom',
    width: 1500,
    height: 360,
    wallHeight: 228,
    floorStyle: 'warm_maple',
    wallColor: '#FDF6E7',
    wainscotColor: '#8EC5B6',
    baseboardColor: '#C8844A',
    spawn: { x: 260, y: 175, facing: 'front' },

    wallProps: [
      { type: 'poster', x: 235, y: 44, w: 84, h: 104, title: 'SCHOOL RULES', accent: '#3A7CA5' },
      { type: 'chalkboard', x: 350, y: 30, w: 380, h: 124, label: 'DETENTION CLUB 101', sub1: '1. No Running in Halls   2. Stay Sharp', sub2: 'Today: Free Roam & Social Observation' },
      { type: 'clock', x: 778, y: 44, r: 22 },
      { type: 'window', x: 840, y: 26, w: 175, h: 118 },
      { type: 'window', x: 1050, y: 26, w: 175, h: 118 },
      { type: 'poster', x: 1252, y: 48, w: 82, h: 96, title: 'NO RUNNING', accent: '#D9534F' }
    ],

    props: [
      { id: 'bookshelf_1', type: 'bookshelf', x: 34, y: 22, w: 72, d: 32, h: 116, solid: true },
      { id: 'teacher_desk', type: 'teacher_desk', x: 135, y: 58, w: 150, d: 34, h: 54, solid: true },

      { id: 'desk_1', type: 'student_desk', x: 430, y: 92, w: 118, d: 30, h: 46, solid: true },
      { id: 'desk_2', type: 'student_desk', x: 700, y: 92, w: 118, d: 30, h: 46, solid: true },
      { id: 'desk_3', type: 'student_desk', x: 970, y: 92, w: 118, d: 30, h: 46, solid: true },

      { id: 'desk_4', type: 'student_desk', x: 430, y: 198, w: 118, d: 30, h: 46, solid: true },
      { id: 'desk_5', type: 'student_desk', x: 700, y: 198, w: 118, d: 30, h: 46, solid: true },
      { id: 'desk_6', type: 'student_desk', x: 970, y: 198, w: 118, d: 30, h: 46, solid: true },

      { id: 'desk_7', type: 'student_desk', x: 430, y: 304, w: 118, d: 30, h: 46, solid: true },
      { id: 'desk_8', type: 'student_desk', x: 700, y: 304, w: 118, d: 30, h: 46, solid: true },
      { id: 'desk_9', type: 'student_desk', x: 970, y: 304, w: 118, d: 30, h: 46, solid: true }
    ],

    doors: [
      {
        id: 'door_to_corridor',
        label: 'Main Corridor',
        edge: 'north',
        x: 1364,
        y: 0,
        w: 88,
        d: 26,
        targetRoomId: 'corridor_main',
        targetX: 280,
        targetY: 76,
        targetFacing: 'front'
      }
    ],

    interactables: [
      {
        id: 'int_chalkboard',
        x: 540,
        y: 44,
        radius: 95,
        prompt: 'Read Chalkboard',
        message: 'Chalkboard: "Detention Club 101 — Keep your eyes on your own desk!"'
      },
      {
        id: 'int_window',
        x: 930,
        y: 42,
        radius: 85,
        prompt: 'Look Outside',
        message: 'Warm sunlight over the courtyard. A great day to stay out of trouble.'
      },
      {
        id: 'int_teacher_desk',
        x: 210,
        y: 100,
        radius: 80,
        prompt: 'Teacher Desk',
        message: 'A stack of detention slips and a warm mug of coffee.'
      }
    ]
  },

  corridor_main: {
    id: 'corridor_main',
    name: 'Main Corridor',
    type: 'hallway',
    width: 2400,
    height: 360,
    wallHeight: 228,
    floorStyle: 'checkered_warm',
    wallColor: '#FDF6E7',
    wainscotColor: '#8EC5B6',
    baseboardColor: '#C8844A',
    spawn: { x: 280, y: 80, facing: 'front' },

    wallProps: [
      { type: 'bulletin_board', x: 740, y: 38, w: 190, h: 96, label: 'CLUBS & NOTICES' },
      { type: 'cctv_camera', x: 960, y: 20, w: 30, h: 22 },
      { type: 'window', x: 1580, y: 26, w: 175, h: 118 },
      { type: 'cctv_camera', x: 1810, y: 20, w: 30, h: 22 },
      { type: 'poster', x: 2030, y: 44, w: 108, h: 96, title: 'CAFETERIA ->', accent: '#E09145' },
      { type: 'exit_sign', x: 2248, y: 34, w: 88, h: 26, label: 'CAFETERIA' }
    ],

    props: [
      { id: 'locker_1', type: 'locker_bank', x: 56, y: 12, w: 154, d: 28, h: 148, startNum: 1, solid: true },
      { id: 'locker_2', type: 'locker_bank', x: 376, y: 12, w: 154, d: 28, h: 148, startNum: 5, solid: true },
      { id: 'locker_3', type: 'locker_bank', x: 540, y: 12, w: 154, d: 28, h: 148, startNum: 9, solid: true },

      { id: 'fountain_1', type: 'water_fountain', x: 970, y: 16, w: 46, d: 26, h: 68, solid: true },
      { id: 'trash_1', type: 'trash_bin', x: 334, y: 22, w: 34, d: 26, h: 44, solid: true },

      { id: 'locker_4', type: 'locker_bank', x: 1210, y: 12, w: 154, d: 28, h: 148, startNum: 13, solid: true },
      { id: 'locker_5', type: 'locker_bank', x: 1374, y: 12, w: 154, d: 28, h: 148, startNum: 17, solid: true },
      { id: 'locker_6', type: 'locker_bank', x: 2005, y: 12, w: 154, d: 28, h: 148, startNum: 21, solid: true },

      { id: 'bench_1', type: 'bench', x: 580, y: 218, w: 136, d: 30, h: 40, solid: true },
      { id: 'bench_2', type: 'bench', x: 1480, y: 218, w: 136, d: 30, h: 40, solid: true }
    ],

    doors: [
      {
        id: 'door_to_1a',
        label: 'Classroom 1-A',
        edge: 'north',
        x: 236,
        y: 0,
        w: 88,
        d: 26,
        targetRoomId: 'classroom_1a',
        targetX: 1408,
        targetY: 76,
        targetFacing: 'front'
      },
      {
        id: 'door_1b',
        label: 'Classroom 1-B',
        edge: 'north',
        x: 1080,
        y: 0,
        w: 88,
        d: 26,
        targetRoomId: 'classroom_1b',
        targetX: 140,
        targetY: 76,
        targetFacing: 'front'
      },
      {
        id: 'door_1c',
        label: 'Classroom 1-C',
        edge: 'north',
        x: 1860,
        y: 0,
        w: 88,
        d: 26,
        lockedMessage: 'Classroom 1-C: Quiet! Midterm prep in progress.'
      },
      {
        id: 'door_to_cafeteria',
        label: 'Cafeteria',
        edge: 'north',
        isDouble: true,
        x: 2224,
        y: 0,
        w: 136,
        d: 26,
        targetRoomId: 'cafeteria',
        targetX: 160,
        targetY: 78,
        targetFacing: 'front'
      }
    ],

    interactables: [
      {
        id: 'int_lockers',
        x: 450,
        y: 62,
        radius: 85,
        prompt: 'Check Locker #07',
        message: 'Locker #07 is jammed. Someone taped a comic doodle inside.'
      },
      {
        id: 'int_bulletin',
        x: 835,
        y: 62,
        radius: 90,
        prompt: 'Read Notice Board',
        message: 'Notice: "Cafeteria serves Pizza Fridays! No food fights."'
      },
      {
        id: 'int_fountain',
        x: 993,
        y: 62,
        radius: 75,
        prompt: 'Use Water Fountain',
        message: 'Refreshing! Cold water keeps you ready for the next period.'
      }
    ]
  },

  classroom_1b: {
    id: 'classroom_1b',
    name: 'Classroom 1-B',
    type: 'classroom',
    width: 1440,
    height: 360,
    wallHeight: 228,
    floorStyle: 'warm_maple',
    wallColor: '#FBF3E4',
    wainscotColor: '#7EA8BE',
    baseboardColor: '#C8844A',
    spawn: { x: 140, y: 120, facing: 'front' },

    wallProps: [
      { type: 'window', x: 240, y: 26, w: 175, h: 118 },
      { type: 'poster', x: 446, y: 44, w: 86, h: 102, title: 'SCIENCE FAIR', accent: '#52B765' },
      { type: 'chalkboard', x: 565, y: 30, w: 380, h: 124, label: 'ROOM 1-B — HISTORY & CIVICS', sub1: 'Ch. 4: School Rules & Consequences', sub2: 'Group Notes Due Before Lunch!' },
      { type: 'clock', x: 990, y: 44, r: 22 },
      { type: 'poster', x: 1046, y: 46, w: 88, h: 98, title: 'STUDY CLUB', accent: '#8B5CF6' },
      { type: 'window', x: 1170, y: 26, w: 175, h: 118 }
    ],

    props: [
      // Teacher desk on right-center in 1-B (distinct from 1-A!)
      { id: 'b_teacher_desk', type: 'teacher_desk', x: 1150, y: 58, w: 150, d: 34, h: 54, solid: true },
      { id: 'b_bookshelf', type: 'bookshelf', x: 1340, y: 22, w: 72, d: 32, h: 116, solid: true },

      // 2x3 + front pairs arranged with wide central aisle
      { id: 'b_desk_1', type: 'student_desk', x: 310, y: 96, w: 118, d: 30, h: 46, solid: true },
      { id: 'b_desk_2', type: 'student_desk', x: 560, y: 96, w: 118, d: 30, h: 46, solid: true },
      { id: 'b_desk_3', type: 'student_desk', x: 830, y: 96, w: 118, d: 30, h: 46, solid: true },

      { id: 'b_desk_4', type: 'student_desk', x: 310, y: 210, w: 118, d: 30, h: 46, solid: true },
      { id: 'b_desk_5', type: 'student_desk', x: 560, y: 210, w: 118, d: 30, h: 46, solid: true },
      { id: 'b_desk_6', type: 'student_desk', x: 830, y: 210, w: 118, d: 30, h: 46, solid: true },

      { id: 'b_desk_7', type: 'student_desk', x: 435, y: 306, w: 118, d: 30, h: 46, solid: true },
      { id: 'b_desk_8', type: 'student_desk', x: 705, y: 306, w: 118, d: 30, h: 46, solid: true }
    ],

    doors: [
      {
        id: 'door_1b_to_corridor',
        label: 'Main Corridor',
        edge: 'north',
        x: 96,
        y: 0,
        w: 88,
        d: 26,
        targetRoomId: 'corridor_main',
        targetX: 1124,
        targetY: 76,
        targetFacing: 'front'
      }
    ],

    interactables: [
      {
        id: 'int_1b_board',
        x: 755,
        y: 44,
        radius: 95,
        prompt: 'Read 1-B Chalkboard',
        message: 'Chalkboard: "History & Civics — Who started the great cafeteria food fight?"'
      },
      {
        id: 'int_1b_bookshelf',
        x: 1365,
        y: 66,
        radius: 80,
        prompt: 'Browse Bookshelf',
        message: 'Dusty yearbooks and a comic book hidden inside a history binder.'
      }
    ]
  },

  cafeteria: {
    id: 'cafeteria',
    name: 'Cafeteria',
    type: 'cafeteria',
    width: 1800,
    height: 360,
    wallHeight: 228,
    floorStyle: 'cafeteria_tile',
    wallColor: '#FFF7E8',
    wainscotColor: '#E8A87C',
    baseboardColor: '#B96C28',
    spawn: { x: 160, y: 120, facing: 'front' },
    isLargeSocial: true,

    wallProps: [
      { type: 'poster', x: 300, y: 42, w: 100, h: 98, title: 'PIZZA FRIDAY', accent: '#D9534F' },
      { type: 'window', x: 440, y: 26, w: 200, h: 118 },
      { type: 'clock', x: 690, y: 44, r: 22 },
      { type: 'menu_board', x: 760, y: 32, w: 340, h: 114, label: 'TODAY’S LUNCH MENU' },
      { type: 'window', x: 1150, y: 26, w: 200, h: 118 },
      { type: 'cctv_camera', x: 1400, y: 20, w: 30, h: 22 },
      { type: 'poster', x: 1455, y: 44, w: 96, h: 96, title: 'NO FOOD FIGHT', accent: '#3A7CA5' }
    ],

    props: [
      // Food serving counter along back-center-right
      { id: 'serving_counter_1', type: 'serving_counter', x: 740, y: 38, w: 380, d: 44, h: 66, solid: true },

      // Vending machine & trash bins
      { id: 'vending_1', type: 'vending_machine', x: 1630, y: 18, w: 94, d: 34, h: 142, solid: true },
      { id: 'cafe_trash_1', type: 'trash_bin', x: 310, y: 22, w: 34, d: 26, h: 44, solid: true },
      { id: 'cafe_trash_2', type: 'trash_bin', x: 1560, y: 22, w: 34, d: 26, h: 44, solid: true },

      // 4 Long sunlit cafeteria lunch tables with attached benches (wide aisles for Y-sorting)
      { id: 'lunch_table_1', type: 'lunch_table', x: 340, y: 146, w: 240, d: 46, h: 44, solid: true },
      { id: 'lunch_table_2', type: 'lunch_table', x: 780, y: 146, w: 240, d: 46, h: 44, solid: true },
      { id: 'lunch_table_3', type: 'lunch_table', x: 1220, y: 146, w: 240, d: 46, h: 44, solid: true },

      { id: 'lunch_table_4', type: 'lunch_table', x: 540, y: 268, w: 260, d: 46, h: 44, solid: true },
      { id: 'lunch_table_5', type: 'lunch_table', x: 1020, y: 268, w: 260, d: 46, h: 44, solid: true }
    ],

    doors: [
      {
        id: 'door_cafe_to_corridor',
        label: 'Main Corridor',
        edge: 'north',
        isDouble: true,
        x: 92,
        y: 0,
        w: 136,
        d: 26,
        targetRoomId: 'corridor_main',
        targetX: 2292,
        targetY: 78,
        targetFacing: 'front'
      }
    ],

    interactables: [
      {
        id: 'int_serving_counter',
        x: 930,
        y: 102,
        radius: 105,
        prompt: 'Check Lunch Counter',
        message: 'Mystery meatloaf, crispy fries, and warm cheese pizza slices!'
      },
      {
        id: 'int_vending',
        x: 1677,
        y: 74,
        radius: 85,
        prompt: 'Inspect Vending Machine',
        message: 'Sparkling apple soda ($1.50). Somebody already tried shaking it.'
      }
    ]
  }
};
