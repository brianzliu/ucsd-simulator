import type { Quest } from '../types';

export const ACT_THREE: readonly Quest[] = [
  {
    id: 'blue_line', kind: 'main', act: 3, title: 'Blue Line',
    summary: 'A yellow envelope turned up with a trolley transfer stuck to it. Someone rides in with the tapes.',
    if: 'quest:blue_book',
    when: { label: 'Week 2, Tuesday', hour: 16.8 },
    reward: { cash: 130, gpa: 0.03 },
    steps: [
      {
        id: 'plan', do: 'talk', who: 'dez', objective: 'Meet Dez below the trolley station',
        cast: [{ who: 'dez', at: 'station_plaza', pose: 'lean' }],
        scene: [
          ['dez', 'So the transfer was stamped Tuesday, a bit before five. Same as last week’s. Whoever it is, they commute.'],
          ['you', 'You worked that out?'],
          ['dez', 'I do my best thinking about things that aren’t due.'],
          ['dez', 'You take the platform. I’ll stay here and look casual.'],
          ['narrator', 'He looks extremely not casual.'],
        ],
      },
      {
        id: 'platform', do: 'trolley', at: 'platform', radius: 14, objective: 'Be on the platform when the Blue Line pulls in',
        after: [
          ['narrator', 'The doors open. A stroller, a cello, a man asleep on his feet.'],
          ['narrator', 'And a clipboard. And under the clipboard, a shoebox full of yellow envelopes.'],
        ],
      },
      {
        id: 'ines_box', do: 'talk', who: 'ines', objective: 'Stop Ines',
        cast: [{ who: 'ines', at: 'platform_end' }],
        scene: [
          ['ines', '...'],
          ['you', 'Condition reports?'],
          ['ines', 'I’m a terrible liar. I’ve known since I was six.'],
          { choose: [
            { say: 'You had us running all over campus.', then: [
              ['ines', 'I did. I’m sorry. You were quicker than I thought. Nobody was supposed to find the second one until spring.'],
            ] },
            { say: 'Are you all right?', set: { ines_kind: true }, then: [
              ['ines', 'Nobody’s asked me that with the shoebox out.'],
              ['ines', 'Not really. Thank you.'],
            ] },
          ] },
          ['ines', 'Skip was my dad. Samuel Moran. He died in April.'],
          ['ines', 'I was clearing the garage and there was a box that said LOW TIDE. I’d never heard of it. Thirty years, and he never said a word.'],
          ['ines', 'Walk down with me. I can’t do this next to the ticket machine.'],
        ],
        set: { ines_known: true },
      },
      {
        id: 'walk_ines', do: 'follow', who: 'ines', objective: 'Walk with Ines',
        cast: [{ who: 'dez', at: null }],
        route: ['station_walk_1', 'station_walk_2', 'station_walk_3', 'amphitheater'], speed: 1.9, leash: 12,
        barks: [
          { at: 0.03, who: 'ines', text: 'He was on ships till I was nine. Then he fixed radios. He was so quiet. And then I hear that voice on the tape.' },
          { at: 0.25, who: 'you', text: 'So why the envelopes?' },
          { at: 0.36, who: 'ines', text: 'The last tape says “For Marina” on it. That’s all. No last name, no address.' },
          { at: 0.56, who: 'ines', text: 'I thought, if she’s still around here, she’ll see one. She’d know what they were.' },
          { at: 0.78, who: 'ines', text: 'Instead I got you. No offense.' },
        ],
      },
      {
        id: 'promise', do: 'talk', who: 'ines', objective: 'Hear Ines out',
        cast: [{ who: 'ines', at: 'amphitheater' }],
        scene: [
          ['you', 'Have you listened to it? The last one?'],
          ['ines', 'No. It’s not mine.'],
          ['ines', 'There’s a man down at Scripps who ran the pier when Dad was a student. He won’t answer email. He might answer a person.'],
          ['ines', 'Dr. Whitlow. He takes the water temperature every morning at six. Every morning. I think since the seventies.'],
          ['you', 'I’ll go.'],
        ],
      },
    ],
  },
  {
    id: 'tide_log', kind: 'main', title: 'The Tide Log',
    summary: 'Dr. Whitlow has measured the ocean every morning for longer than you’ve been alive. He remembers Skip.',
    if: 'quest:blue_line',
    when: { label: 'Winter, Week 2, Thursday', hour: 6 },
    reward: { cash: 140, gpa: 0.05 },
    steps: [
      {
        id: 'whitlow', do: 'talk', who: 'whitlow', objective: 'Find Dr. Whitlow at Scripps Pier',
        cast: [{ who: 'whitlow', at: 'pier_gate' }],
        scene: [
          ['whitlow', 'You’re standing in my reading.'],
          ['you', 'Sorry.'],
          ['whitlow', 'Fourteen point one. It’ll recover. What do you want?'],
          ['you', 'Did you know a student called Skip? Samuel Moran?'],
          ['whitlow', 'I knew his coffee. He stole mine for two years.'],
          ['whitlow', 'He and a girl kept the evening log. She was careful. He was funny. You need both, on a pier.'],
          ['whitlow', 'I heard he’d passed. I put his locker back in order. I don’t know why. It’s shut now and I’ve lost the number.'],
          ['whitlow', 'He told me, mind you. “It’s the year they put the bird up, doc.” I’m an oceanographer. I assumed a gull.'],
        ],
      },
      {
        id: 'locker', do: 'code', at: 'pier_locker', objective: 'Open Skip’s locker',
        prompt: 'Try the combination', label: 'The year they put the bird up', answer: '1983',
        hints: [
          'Wrong. A bird somebody put up on campus. You’ve read its plaque.',
          'The Sun God. The plaque had a year on it.',
          'You text Noor. She answers in four seconds: 1983.',
        ],
        after: [
          ['narrator', 'A sweater, a mug that says DOC’S, and one page from the log, folded small.'],
          ['narrator', 'The numbers are in two hands. One is a scrawl. The other is tall and narrow, like a fence.'],
          ['narrator', 'It’s signed at the bottom. S.M. and M.D.'],
          ['you', 'M.D. Marina’s initials.'],
        ],
        set: { log_page: true },
      },
      {
        id: 'low', do: 'talk', who: 'whitlow', objective: 'Show Dr. Whitlow the page',
        scene: [
          ['whitlow', 'That’s her. Marina wasn’t her name. It was a joke of his. She was from Fresno. She’d never seen a tide.'],
          ['you', 'What happened to her?'],
          ['whitlow', 'She stopped coming. There was some trouble over a transmitter. I wrote a letter. One should write two letters.'],
          ['whitlow', 'She was one course short. I’ve thought about that more than is useful.'],
          ['you', 'Do you remember her real name?'],
          ['whitlow', 'I remember her sevens. She crossed them. You’d know that hand anywhere.'],
        ],
      },
    ],
  },
  {
    id: 'handwriting', kind: 'main', title: 'Crossed Sevens',
    summary: 'You have a page in Marina’s handwriting. Tall, narrow letters, crossed sevens. You’ve seen it before.',
    if: 'quest:tide_log',
    when: { label: 'Winter, Week 3, Monday', hour: 15.6 },
    reward: { cash: 150, gpa: 0.04 },
    steps: [
      {
        id: 'samples', do: 'look', objective: 'Compare the handwriting around campus', need: 3,
        spots: [
          { id: 'ticket', at: 'hopkins_door', prompt: 'Read the ticket on the scooter', scene: [
            ['narrator', 'A parking ticket under a scooter’s brake cable. 7:17 am, Level 7. Every seven has a neat little belt on.'],
          ] },
          { id: 'signup', at: 'student_center', prompt: 'Check the station’s sign-up sheet', scene: [
            ['narrator', 'June’s sign-up sheet. Eleven people, eleven kinds of terrible handwriting. Not one crossed seven.'],
          ] },
          { id: 'card', at: 'price_board', prompt: 'Look at the lost-and-found card', scene: [
            ['narrator', 'FOUND: ONE LEFT SHOE. SEE PARKING OFFICE, WINDOW 7. Tall and narrow. Like a fence.'],
          ] },
        ],
        after: [
          ['narrator', 'You lay the log page next to the warning slip from the grate.'],
          ['you', 'M.D. Whose handwriting is this?'],
          { choose: [
            { say: 'Dr. Whitlow’s.', again: true, then: [['you', 'No. He knew her hand. It wasn’t his. Who writes tickets with crossed sevens?']] },
            { say: 'Tuck’s.', again: true, then: [['you', 'Tuck told me about the grate. He never wrote anything down. Who wrote me that warning?']] },
            { say: 'Officer Dunleavy’s.', then: [
              ['you', '...M. Dunleavy.'],
              ['you', 'Marina’s been giving me parking warnings.'],
            ] },
          ] },
        ],
      },
      {
        id: 'shift_end', do: 'wait', at: 'price_board', from: 17.5, to: 20, radius: 12,
        objective: 'Be at Price Center when Officer Dunleavy’s shift ends',
      },
      {
        id: 'shadow', do: 'follow', who: 'marge', objective: 'Follow Officer Dunleavy. Don’t crowd her',
        route: ['marge_1', 'marge_2', 'marge_3', 'marge_4', 'tree_quiet'], speed: 1.7, tail: { near: 7, far: 38 },
      },
      {
        id: 'sign_off', do: 'scene', objective: 'Listen',
        cast: [{ who: 'marge', at: 'tree_quiet' }],
        scene: [
          ['narrator', 'She goes past the tree that sings and the tree that talks. She stops at the quiet one and puts her palm on the lead.'],
          ['marge', 'This has been Low Tide.'],
          ['marge', 'Mind the rocks.'],
          ['narrator', 'You’ve heard that voice say that before. It was thirty years younger.'],
        ],
        set: { marge_known: true },
      },
    ],
  },
  {
    id: 'rocks', kind: 'main', title: 'Mind the Rocks',
    summary: 'Officer Dunleavy is Marina. She hasn’t said so to anyone since 1994.',
    if: 'quest:handwriting',
    when: { label: 'Winter, Week 3, Tuesday', hour: 8.2 },
    reward: { cash: 150, gpa: 0.04 },
    steps: [
      {
        id: 'morning', do: 'talk', who: 'marge', objective: 'Talk to Officer Dunleavy at the lead trees',
        cast: [{ who: 'marge', at: 'tree_quiet' }],
        scene: [
          ['marge', 'You walk like a marching band. I heard you the whole way last night.'],
          ['you', 'You didn’t say anything.'],
          ['marge', 'Neither did you.'],
          { if: 'owned_up', then: [['marge', 'You told me the truth at the grate. So. I’ll give you one back.']],
            else: [['marge', 'You lied to me about a contact lens. I’m still thinking about that.']] },
          ['marge', 'Margaret Dunleavy. Skip said it sounded like a tugboat. So on air I was Marina.'],
          ['marge', 'I’ve got rounds. If you want the rest you’ll have to keep up.'],
        ],
      },
      {
        id: 'rounds', do: 'follow', who: 'marge', objective: 'Do rounds with Officer Dunleavy',
        route: ['tree_quiet', 'rounds_1', 'rounds_2', 'rounds_3'], speed: 2, leash: 12,
        barks: [
          { at: 0.03, who: 'marge', text: 'The form for the transmitter had my name on it. He was supposed to come in and say it was his.' },
          { at: 0.2, who: 'marge', text: 'I sat in that office till five. Nice carpet. Then they took the scholarship and I took a summer job.' },
          { at: 0.38, who: 'you', text: 'In parking.' },
          { at: 0.46, who: 'marge', text: 'In parking. It was meant to be ten weeks.' },
          { at: 0.64, who: 'marge', text: 'You know what I like about a meter? It says what it is. Time’s up, or it isn’t.' },
          { at: 0.84, who: 'marge', text: 'I see those envelopes and I think, he’s come back. Silly. Who’s been leaving them?' },
        ],
      },
      {
        id: 'news', do: 'talk', who: 'marge', objective: 'Tell her about Skip',
        cast: [{ who: 'marge', at: 'rounds_3' }],
        scene: [
          ['you', 'His daughter. Ines. He died in April.'],
          ['narrator', 'She checks a meter that doesn’t need checking.'],
          ['marge', 'He had a daughter.'],
          ['you', 'There’s one more tape. It has your name on it. Well. Marina’s.'],
          ['marge', 'No.'],
          ['marge', 'I’ve done very well without it. You can tell her I said that. And you can leave my name out of that girl’s radio show.'],
          { choose: [
            { say: 'I won’t tell June.', set: { promised_marge: true }, then: [['marge', 'We’ll see.']] },
            { say: 'I can’t promise that.', then: [['marge', 'No. Well. At least you said so.']] },
          ] },
        ],
      },
      {
        id: 'june_asks', do: 'talk', who: 'june', objective: 'See what June wants',
        cast: [{ who: 'june', at: 'student_center', pose: 'phone' }, { who: 'marge', at: null }],
        scene: [
          ['june', 'Grad school wants a sample by April. A finished one. All I’ve got is a mystery with no end on it.'],
          ['june', 'You know something. You’ve got the face. Dez told me about the face.'],
          { choose: [
            { say: 'It’s Officer Dunleavy.', set: { told_june: true }, then: [
              ['june', '...Parking Dunleavy? She towed my mom.'],
              ['june', 'Oh, this is it. This is the whole thing.'],
              { if: 'promised_marge', then: [['narrator', 'You said you wouldn’t. It took about four hours.']] },
            ] },
            { say: 'I know, and I can’t tell you.', then: [
              ['june', 'That’s worse! That’s so much worse than not knowing!'],
              ['june', '...Is she okay, at least?'],
              ['you', 'I think she’s been okay for thirty years. I don’t know if that’s the same thing.'],
            ] },
          ] },
          ['narrator', 'Your phone buzzes. It’s Ines: “I’m bringing the last tape to campus. I can’t keep it in my kitchen any more.”'],
        ],
        set: { tape5: true },
      },
    ],
  },
];
