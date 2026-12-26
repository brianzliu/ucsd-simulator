import type { Quest } from '../types';

export const ACT_ONE: readonly Quest[] = [
  {
    id: 'move_in', kind: 'main', act: 1, title: 'Move-In Day',
    summary: 'First day. Get your bearings on Library Walk, find your class stone, and see what someone left under another one.',
    when: { label: 'Week 0, Saturday', hour: 10 },
    reward: { cash: 40 },
    steps: [
      {
        id: 'meet_bram', do: 'talk', who: 'bram', objective: 'Talk to the orientation leader',
        cast: [{ who: 'bram', at: 'walk_north', pose: 'wave' }],
        scene: [
          ['bram', 'Hi! Welcome! Are you a new student, a parent, or did you just stop because I made eye contact?'],
          ['you', 'New student.'],
          ['bram', 'Yes! Okay. I’m Bram. I’ve got nine facts, a lanyard for you, and no voice after two o’clock.'],
          ['bram', 'What are you studying? You’re allowed to lie, everybody changes it.'],
          { choose: [
            { say: 'Biology.', set: { major: 'biology' }, then: [['bram', 'You and four thousand friends. Buy the used textbook.']] },
            { say: 'Computer science.', set: { major: 'computer science' }, then: [['bram', 'The basement labs have no windows. It’s a lifestyle.']] },
            { say: 'Visual arts.', set: { major: 'visual arts' }, then: [['bram', 'Oh, you’re going to love it. There’s a house falling off a building.']] },
            { say: 'I have no idea.', set: { major: 'undeclared' }, then: [['bram', 'Best answer I’ve had all day. Honestly.']] },
          ] },
          ['bram', 'So. Those big concrete blocks down the side of the walk? One per graduating class, 1967 all the way out to 2052.'],
          ['bram', 'Yours is 2030. Go stand next to it. It’s tradition.'],
          ['you', 'Is it?'],
          ['bram', 'I started it at nine this morning.'],
        ],
      },
      {
        id: 'class_stone', do: 'look', objective: 'Find the class of 2030 stone on Library Walk',
        search: { at: 'walk_middle', radius: 175 },
        spots: [{ id: '2030', at: 'stone_2030', prompt: 'Stand by your class stone', radius: 2.6, scene: [
          ['narrator', 'CLASS OF 2030. The concrete is warm. The number looks made up.'],
          ['you', 'Four years. Sure. Fine.'],
          ['narrator', 'A few steps back the way you came, something yellow is flapping under the edge of an older stone.'],
        ] }],
      },
      {
        id: 'old_stone', do: 'look', objective: 'Check the class of 1994 stone',
        search: { at: 'walk_middle', radius: 175 },
        spots: [{ id: '1994', at: 'stone_1994', prompt: 'Reach under the stone', radius: 2.6, scene: [
          ['narrator', 'A yellow envelope, held on with new blue tape. Inside is a cassette. An actual cassette.'],
          ['narrator', 'The label is typed: LOW TIDE, No. 1. IF YOU’RE NEW, START HERE.'],
          ['you', '...I’m new.'],
        ] }],
        set: { tape1: true },
      },
    ],
  },
  {
    id: 'roommates', kind: 'main', title: 'Roommate Agreement',
    summary: 'Your room is in Tioga Hall, over in Muir. So is Noor, and so is everything Noor owns.',
    if: 'quest:move_in',
    reward: { cash: 60 },
    steps: [
      {
        id: 'meet_noor', do: 'talk', who: 'noor', objective: 'Find your roommate at Tioga Hall',
        cast: [{ who: 'noor', at: 'tioga_door', pose: 'phone' }],
        scene: [
          ['noor', 'You’re my roommate. I know because I looked you up. Not in a weird way.'],
          ['you', 'In what way?'],
          ['noor', 'In a spreadsheet way. I’m Noor. Human bio. My sister did human bio here and got into every med school that exists.'],
          ['noor', 'First item. There’s one bed by the window.'],
          { choose: [
            { say: 'You take the window.', set: { window: 'noor' }, then: [
              ['noor', 'Oh. I had a whole argument ready. There were slides.'],
              ['noor', 'Thank you. I’m going to be so normal about this.'],
            ] },
            { say: 'Rock, paper, scissors.', set: { window: 'game' }, then: [
              ['narrator', 'You throw paper. Noor throws scissors, without blinking.'],
              ['noor', 'You looked like a paper person.'],
            ] },
            { say: 'I’d like the window, actually.', set: { window: 'you' }, then: [
              ['noor', 'Direct. Okay. I respect it. I hate it.'],
            ] },
          ] },
          ['noor', 'Second item. My uncle left one box at the curb and drove off. It’s the heavy one.'],
          ['you', 'What’s in it?'],
          ['noor', 'A kettle. And some emotional support textbooks.'],
        ],
      },
      {
        id: 'pick_box', do: 'look', objective: 'Get Noor’s box from the curb',
        spots: [{ id: 'box', at: 'tioga_curb', prompt: 'Pick up the box', scene: [
          ['narrator', 'It says KETTLE on one side and BE CAREFUL on the other five.'],
        ] }],
      },
      {
        id: 'carry_box', do: 'look', objective: 'Carry the box to Noor', carrying: 'the kettle box',
        spots: [{ id: 'drop', at: 'tioga_door', prompt: 'Put the box down', scene: [
          ['noor', 'You did it. You carried it like it was a baby.'],
          ['you', 'It weighs more than a baby.'],
          ['noor', 'It’s a very good kettle.'],
        ] }],
      },
      {
        id: 'show_tape', do: 'talk', who: 'noor', objective: 'Show Noor the cassette',
        scene: [
          ['noor', 'What is that? Is that a game?'],
          ['you', 'It’s a tape. It was under one of the stones on Library Walk.'],
          ['noor', '“If you’re new, start here.” Okay, so it’s either a scavenger hunt or how we die.'],
          ['noor', 'The envelope’s new. The tape isn’t. Look, the felt’s gone brown.'],
          ['noor', 'I don’t know anyone who has a tape player. I don’t know anyone who has seen a tape player.'],
          ['narrator', 'Behind you: wheels, a yelp, and somebody stepping off a skateboard very badly.'],
        ],
      },
      {
        id: 'meet_dez', do: 'talk', who: 'dez', objective: 'See if the skater is all right',
        cast: [{ who: 'dez', at: 'tioga_path', pose: 'idle' }],
        scene: [
          ['dez', 'I’m good! I’m good. That crack’s been there since I was a freshman. You’d think I’d know it.'],
          ['you', 'How long ago was that?'],
          ['dez', 'Four years. It’s my fifth. I’m on the scenic route.'],
          ['dez', 'Dez. Wait, is that a cassette? No way. June would lose her mind.'],
          ['noor', 'Who’s June?'],
          ['dez', 'Does the late show at the student station. She’s got decks. She’s got everything. She’s kind of scary.'],
          ['dez', 'She’s usually outside the Student Center. You got wheels?'],
          ['you', 'I have a kettle.'],
          ['dez', 'Take my old board. Seriously, I’ve got three. It pulls left. You’ll bond.'],
        ],
        set: { board: true },
      },
    ],
  },
  {
    id: 'wheels', kind: 'main', title: 'Pulls Left',
    summary: 'Dez lent you a board that pulls left. He’d like to see you keep up on it.',
    if: 'quest:roommates',
    reward: { cash: 80 },
    steps: [
      {
        id: 'ready', do: 'talk', who: 'dez', objective: 'Talk to Dez about the route',
        cast: [{ who: 'dez', at: 'tioga_path' }],
        scene: [
          ['dez', 'Okay. Press 2, that’s the board. Hold Shift if you want to push.'],
          ['dez', 'Down past the Muir dorms, over the bridge of doom, finish at the big gold bird. One minute.'],
          ['you', 'Bridge of doom?'],
          ['dez', 'It’s a crosswalk. Drama helps me focus.'],
        ],
      },
      {
        id: 'ride', do: 'run', objective: 'Ride to the Sun God before time runs out',
        route: ['tioga_path', 'muir_1', 'muir_2', 'muir_3', 'sungod_edge'], seconds: 60, modes: ['skateboard'],
      },
      {
        id: 'finish', do: 'talk', who: 'dez', objective: 'Catch your breath with Dez',
        cast: [{ who: 'dez', at: 'sungod_side', pose: 'cheer' }],
        scene: [
          ['dez', 'Hey! You lived! Most people bail at the dorms.'],
          ['you', 'How did you get here first?'],
          ['dez', 'I know a guy. The guy is a shortcut.'],
          ['dez', 'That’s the Sun God. People get weirdly attached to it. Give it a quarter.'],
          ['dez', 'June’s at the Student Center, just south of here. Don’t touch her headphones. I touched them once.'],
        ],
      },
    ],
  },
  {
    id: 'side_a', kind: 'main', title: 'Side A',
    summary: 'June has a tape deck. The tape has two voices on it, and directions.',
    if: 'quest:wheels',
    when: { label: 'Week 1, Monday', hour: 17.2 },
    reward: { cash: 100, gpa: 0.03 },
    steps: [
      {
        id: 'meet_june', do: 'talk', who: 'june', objective: 'Find June outside the Student Center',
        cast: [{ who: 'june', at: 'student_center', pose: 'lean' }],
        scene: [
          ['june', 'If this is about the noise, it was art.'],
          ['you', 'Dez said you have a tape deck.'],
          ['june', 'Dez says a lot. Show me.'],
          ['june', '...Where did you get this?'],
          ['you', 'Under the class of 1994.'],
          ['june', 'Low Tide was a pirate show. Two students, no license, one winter. They ran the signal through the steam tunnels.'],
          ['june', 'There are no recordings. I’ve looked for two years. There are no recordings, and you had one in your pocket with gum.'],
          ['june', 'Sit. Don’t breathe on the deck.'],
        ],
      },
      {
        id: 'hear_one', do: 'listen', at: 'student_center', seconds: 6, radius: 6, sound: 'tape', objective: 'Listen to the tape',
        after: [
          ['skip', 'Is it on? It’s on. Good evening, whoever you are. This is Low Tide.'],
          ['marina', 'We’re not allowed to be here.'],
          ['skip', 'We’re not allowed to be here! I’m Skip. That’s Marina, she’s the one with the grades.'],
          ['marina', 'If you’re new, this is for you. Nobody tells you anything at this school, so we will.'],
          ['skip', 'Lesson one. In the trees west of the library there are three that aren’t trees. They’re wearing lead.'],
          ['marina', 'One of them sings. One of them talks. Go at night and find the one that keeps its mouth shut.'],
          ['skip', 'It’s keeping something for you.'],
          ['june', 'That’s 1993. Those trees went in in ’86. They’re still there.'],
          ['june', 'New deal. You find the tapes, I play the tapes, and I get to make the documentary. I need this one. Okay?'],
          { choose: [
            { say: 'Deal.', set: { june_deal: true }, then: [['june', 'Great. I’ve already named it.']] },
            { say: 'Let’s see what’s on them first.', then: [['june', 'Careful person. Annoying. Fine.']] },
          ] },
        ],
      },
      {
        id: 'dusk', do: 'wait', at: 'lead_trees', from: 19, to: 5, radius: 14, objective: 'Go to the lead trees after dark',
      },
      {
        id: 'singing', do: 'listen', at: 'tree_song', seconds: 8, radius: 5, sound: 'tree', objective: 'Stand still by the tree that sings',
        after: [
          ['narrator', 'Grey metal, seams like a quilt. Somewhere inside it, very quietly, a country song.'],
          ['you', 'I’m being serenaded by plumbing.'],
        ],
      },
      {
        id: 'silent', do: 'look', objective: 'Find the tree that keeps quiet',
        search: { at: 'lead_trees', radius: 40 },
        spots: [
          { id: 'talker', decoy: true, at: 'tree_talk', prompt: 'Listen to the tree', radius: 3, scene: [
            ['narrator', 'A dry voice inside the lead is reading a poem to nobody.'],
            ['you', 'Not you, then.'],
          ] },
          { id: 'quiet', at: 'tree_quiet', prompt: 'Listen to the tree', radius: 3, scene: [
            ['narrator', 'Nothing. Just leaves, and a scooter complaining a long way off.'],
            ['narrator', 'There’s a slit in the seam at shoulder height, and a yellow envelope folded into it. LOW TIDE, No. 2.'],
          ] },
        ],
        set: { tape2: true },
        after: [
          ['you', 'The tape is thirty years old.'],
          ['you', 'The sticky tape isn’t. Somebody put this here last week.'],
        ],
      },
    ],
  },
];
