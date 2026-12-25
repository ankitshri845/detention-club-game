/**
 * Expanded front-elevated 2.5D room definitions:
 * - classroom_1a: 1500px wide, 3x3 desks with wide aisles, teacher podium, bookshelf, sunlit windows, exit door on right.
 * - corridor_main: 2400px wide, numbered metal lockers, 3 classroom doors (1-A, 1-B, 1-C), notice board, water fountain, CCTV.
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
      { type: 'chalkboard', x: 350, y: 30, w: 380, h: 124, label: 'DETENTION CLUB 101' },
      { type: 'clock', x: 778, y: 44, r: 22 },
      { type: 'window', x: 840, y: 26, w: 175, h: 118 },
      { type: 'window', x: 1050, y: 26, w: 175, h: 118 },
      { type: 'poster', x: 1252, y: 48, w: 82, h: 96, title: 'NO RUNNING', accent: '#D9534F' }
    ],

    props: [
      // Bookshelf & Teacher desk/podium on left
      { id: 'bookshelf_1', type: 'bookshelf', x: 34, y: 22, w: 72, d: 32, h: 116, solid: true },
      { id: 'teacher_desk', type: 'teacher_desk', x: 135, y: 58, w: 150, d: 34, h: 54, solid: true },

      // 3 columns x 3 rows of student desks (wide walkable aisles)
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
      { type: 'window', x: 2040, y: 26, w: 175, h: 118 },
      { type: 'exit_sign', x: 2270, y: 34, w: 72, h: 26 }
    ],

    props: [
      // Tall numbered metal lockers
      { id: 'locker_1', type: 'locker_bank', x: 56, y: 12, w: 154, d: 28, h: 148, startNum: 1, solid: true },
      { id: 'locker_2', type: 'locker_bank', x: 376, y: 12, w: 154, d: 28, h: 148, startNum: 5, solid: true },
      { id: 'locker_3', type: 'locker_bank', x: 540, y: 12, w: 154, d: 28, h: 148, startNum: 9, solid: true },

      // Water fountain & trash bin
      { id: 'fountain_1', type: 'water_fountain', x: 970, y: 16, w: 46, d: 26, h: 68, solid: true },
      { id: 'trash_1', type: 'trash_bin', x: 334, y: 22, w: 34, d: 26, h: 44, solid: true },

      { id: 'locker_4', type: 'locker_bank', x: 1210, y: 12, w: 154, d: 28, h: 148, startNum: 13, solid: true },
      { id: 'locker_5', type: 'locker_bank', x: 1374, y: 12, w: 154, d: 28, h: 148, startNum: 17, solid: true },
      { id: 'locker_6', type: 'locker_bank', x: 2220, y: 12, w: 154, d: 28, h: 148, startNum: 21, solid: true },

      // Corridor benches for Y-sorting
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
        lockedMessage: 'Classroom 1-B is in session! (Opens in Stage 2+)'
      },
      {
        id: 'door_1c',
        label: 'Classroom 1-C',
        edge: 'north',
        x: 1890,
        y: 0,
        w: 88,
        d: 26,
        lockedMessage: 'Classroom 1-C: Quiet! Pop quiz in progress.'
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
        message: 'Notice: "Detention Club meets daily. Attendance is... involuntary."'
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
  }
};
