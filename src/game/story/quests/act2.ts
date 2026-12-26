import type { Quest } from '../types';

export const ACT_TWO: readonly Quest[] = [
  {
    id: 'two_fences', kind: 'main', act: 2, title: 'Two Fences',
    summary: 'Tape two sends you into the eucalyptus, to a spot where two very tall purple fences become one.',
    if: 'quest:side_a',
    when: { label: 'Week 4, Tuesday', hour: 13.5 },
    reward: { cash: 110, gpa: 0.03 },
    steps: [
      {
        id: 'june_two', do: 'talk', who: 'june', objective: 'Play tape two with June',
        cast: [{ who: 'june', at: 'student_center', pose: 'phone' }],
        scene: [
          ['june', 'I’ve cleaned the heads twice. I’ve eaten nothing. Play it.'],
          ['marina', 'This is Low Tide. It’s forty-eight degrees and Skip is wearing shorts.'],
          ['skip', 'Lesson two. There are two blue-violet fences in the grove by the faculty club. Everyone walks past them.'],
          ['skip', 'They’re not in your way. They’re not in anyone’s way. That’s sort of the point.'],
          ['marina', 'But there’s a place to stand where the two of them turn into one.'],
          ['skip', 'Stand there. Then you’ve seen it. Then you’re one of us.'],
          ['june', 'Get me a picture from that spot. I need something to put over the audio.'],
        ],
      },
      {
        id: 'line_up', do: 'photo', objective: 'Photograph the violet fences where they line up as one',
        subject: 'violet_v', height: 3.4, from: 'v_aligned', radius: 6, hideSpot: true,
        hint: 'You can still see two fences. Walk around until one hides behind the other.',
        after: [
          ['narrator', 'For one step, just one, the two fences are a single fence. Then you breathe and it’s gone.'],
          ['you', 'Okay. That’s pretty good.'],
        ],
      },
      {
        id: 'meet_ines', do: 'talk', who: 'ines', objective: 'Talk to the woman with the clipboard',
        cast: [{ who: 'ines', at: 'v_path', pose: 'idle' }],
        scene: [
          ['ines', 'You found the line. Most people need a map.'],
          ['you', 'You know about the line?'],
          ['ines', 'I look after the collection’s paperwork. Condition reports. This one has had a spider in it since August.'],
          ['ines', 'Ines. Visual arts, fourth year of a three-year degree.'],
          ['you', 'Have you seen anyone leaving envelopes around?'],
          ['ines', '...Envelopes. No. I’d write that down.'],
          ['ines', 'You dropped this, though.'],
          ['narrator', 'It’s a yellow card. You did not drop it.'],
          ['ines', 'Go see the bird while you’re here. Read the plaque. People never read the plaque.'],
        ],
      },
      {
        id: 'plaque', do: 'look', objective: 'Read the plaque at the Sun God',
        spots: [{ id: 'plaque', at: 'sungod_edge', prompt: 'Read the plaque', scene: [
          ['narrator', 'NIKI DE SAINT PHALLE. SUN GOD. 1983. Somebody has given the bird a lei and a traffic cone.'],
          ['narrator', 'You turn the card over. Typed, same as the labels:'],
          ['narrator', '“HOW MANY STONES MAKE THE BEAR. WHICH FLOOR THE HOUSE LANDED ON. HOW MANY TREES WEAR LEAD.”'],
          ['narrator', '“THE BOX IS WHERE THE BEAR CAN SEE IT.”'],
        ] }],
        set: { card: true },
      },
    ],
  },
  {
    id: 'three_numbers', kind: 'main', title: 'Three Numbers',
    summary: 'Three campus artworks, three numbers, one locked box somewhere the Bear can see it.',
    if: 'quest:two_fences',
    reward: { cash: 120, gpa: 0.04 },
    steps: [
      {
        id: 'bear', do: 'look', objective: 'Count the stones in the Bear',
        spots: [{ id: 'bear', at: 'bear_front', prompt: 'Look up at the Bear', radius: 7, scene: [
          ['narrator', 'A teddy bear, twenty-three feet tall, made of boulders nobody has sanded. Ears, arms, legs. Count them.'],
          ['you', 'How do you even hug that?'],
        ] }],
      },
      {
        id: 'house', do: 'look', objective: 'Find the house that landed on Jacobs Hall',
        spots: [{ id: 'house', at: 'jacobs_south', prompt: 'Look up at the little blue house', radius: 8, scene: [
          ['narrator', 'A small blue cottage, tipped over the corner of the roof as if it slid there. There are curtains.'],
          ['narrator', 'You count the stories underneath it.'],
          ['you', 'Lead trees I already know. I’ve met them.'],
        ] }],
      },
      {
        id: 'box', do: 'code', at: 'bear_box', objective: 'Open the box near the Bear',
        prompt: 'Try the padlock', label: 'Bear stones, house floor, lead trees', answer: '873',
        hints: [
          'It doesn’t open. The order is on the card: Bear, house, trees.',
          'Two ears, two arms, two legs. And there’s a head and a body.',
          'The house landed on seven. There were three trees in the grove.',
        ],
        set: { tape3: true },
        after: [
          ['narrator', 'It clicks. Inside: LOW TIDE, No. 3, and a peppermint that nobody should eat.'],
          ['you', 'Hang on.'],
        ],
      },
      {
        id: 'dates', do: 'talk', who: 'dez', objective: 'Tell Dez what’s bothering you',
        cast: [{ who: 'dez', at: 'mall_west', pose: 'lean' }],
        scene: [
          ['dez', 'You’ve got a face on.'],
          ['you', 'The tapes are from 1993. When did they put the Bear in?'],
          ['dez', '2005. It’s on the sign. The house is 2012, I remember my sister talking about it.'],
          { choose: [
            { say: 'So the riddle can’t be from 1993.', then: [['dez', '...Oh, that’s creepy. I love that.']] },
            { say: 'So Skip could see the future?', then: [['dez', 'Or. Or! Somebody typed that card, like, now.']] },
          ] },
          ['you', 'Somebody here has the rest of the tapes. They’re putting them out one at a time.'],
          ['dez', 'For who, though? For you?'],
          ['you', 'I don’t think they know who for.'],
        ],
      },
    ],
  },
  {
    id: 'meter', kind: 'main', title: 'Meter Running',
    summary: 'Tape three says the campus breathes through a grate by the Gilman garage. Parking enforcement says you shouldn’t be there.',
    if: 'quest:three_numbers',
    when: { label: 'Week 5, Thursday', hour: 20.6 },
    reward: { cash: 120 },
    steps: [
      {
        id: 'tuck', do: 'talk', who: 'tuck', objective: 'Ask the facilities guy about the tunnels',
        cast: [{ who: 'tuck', at: 'gilman_corner', pose: 'lean' }],
        scene: [
          ['tuck', 'June said a kid would come. You’re the kid.'],
          ['you', 'Tape three says there’s a grate at the garage that breathes.'],
          ['tuck', 'Steam tunnel vent. It’s warm all winter. Raccoons line up for it like a spa.'],
          ['you', 'Can I get into the tunnels?'],
          ['tuck', 'No. It’s dark, it’s hot, it’s asbestos. Nobody goes in, me included, and I’ve got the key.'],
          ['tuck', 'You can stand on a grate, though. No law against a grate. There’s just Dunleavy.'],
          ['you', 'Who’s Dunleavy?'],
          ['tuck', 'Parking. Thirty-two years. Never let one go. She closes that corner at eight and she means it.'],
          ['tuck', 'Watch which way she’s facing. That’s all I’ve got.'],
        ],
      },
      {
        id: 'creep', do: 'sneak', objective: 'Reach the grate without Officer Dunleavy noticing',
        from: 'gilman_corner', to: 'gilman_grate',
        cast: [{ who: 'tuck', at: null }],
        guards: [{ who: 'marge', patrol: ['gilman_beat_1', 'gilman_beat_2'] }],
        after: [
          ['narrator', 'Warm air, and a smell like a school in winter. Wedged in the frame is an envelope: LOW TIDE, No. 4.'],
          ['narrator', 'Then a flashlight lands on your shoes.'],
        ],
        set: { tape4: true },
      },
      {
        id: 'caught', do: 'talk', who: 'marge', objective: 'Face Officer Dunleavy',
        cast: [{ who: 'marge', at: 'gilman_grate_side' }],
        scene: [
          ['marge', 'Evening. This corner’s closed.'],
          ['you', 'I’m not parked.'],
          ['marge', 'You’re stationary. I can work with stationary.'],
          ['marge', 'What are you doing on my grate?'],
          { choose: [
            { say: 'I snuck past you to get this. I’m sorry.', set: { owned_up: true }, then: [
              ['marge', 'Huh.'],
              ['marge', 'You know how many people have told me the truth on the first try? I keep a list. It’s a short list.'],
            ] },
            { say: 'I dropped a contact lens.', then: [
              ['marge', 'You’re wearing glasses in your student photo.'],
              ['you', 'You’ve seen my student photo?'],
              ['marge', 'I have now.'],
            ] },
          ] },
          ['marge', 'Let me see the envelope.'],
          ['narrator', 'She holds it under the flashlight a good while longer than it takes to read three words.'],
          ['marge', '...Where’d you find this?'],
          ['you', 'It was just here.'],
          ['marge', 'Go home. It’s late. Warning, no fine.'],
          ['narrator', 'She fills in the slip by hand. Tall, narrow letters, like a fence.'],
        ],
        set: { warning_slip: true },
      },
    ],
  },
  {
    id: 'blue_book', kind: 'main', title: 'Blue Book',
    summary: 'Noor has a midterm at Peterson in a few minutes, and her exam book is nowhere near Peterson.',
    if: 'quest:meter',
    when: { label: 'Week 6, Friday', hour: 8.7 },
    reward: { cash: 130, gpa: 0.08 },
    steps: [
      {
        id: 'call', do: 'scene', objective: 'Answer the phone',
        scene: [
          ['narrator', 'Your phone rings. Nobody under thirty calls. It’s Noor.'],
          ['noor', 'I left my blue book and my calculator at Geisel. By the front steps. The midterm’s at nine. In Peterson. I’m already in Peterson.'],
          ['you', 'I’m on it.'],
          ['noor', 'I’m not panicking. This is my regular voice.'],
        ],
      },
      {
        id: 'fetch', do: 'look', objective: 'Get Noor’s things from the Geisel entrance',
        spots: [{ id: 'bag', at: 'geisel_front', prompt: 'Grab the tote bag', radius: 4, scene: [
          ['narrator', 'One tote bag. One blue book, one calculator, one laminated study plan. She laminated it.'],
        ] }],
      },
      {
        id: 'dash', do: 'run', objective: 'Get the blue book to Peterson Hall before nine',
        route: ['geisel_front', 'dash_1', 'dash_2', 'peterson_door'], seconds: 42, modes: ['scooter', 'skateboard'],
        after: [
          ['noor', 'You’re sweating on my blue book. That’s fine. That’s love.'],
          ['narrator', 'The door shuts. Fifty minutes go by. You learn a lot about a bench.'],
        ],
      },
      {
        id: 'after_exam', do: 'talk', who: 'noor', objective: 'Ask Noor how it went',
        clock: { hour: 10, label: 'Fifty minutes later' },
        cast: [{ who: 'noor', at: 'peterson_door', pose: 'phone' }],
        scene: [
          ['noor', 'I finished early.'],
          ['you', 'That’s good!'],
          ['noor', 'I finished early because I drew the cell instead of labeling it. It’s a really nice cell.'],
          ['noor', 'Walk with me? I don’t want to be near the building.'],
        ],
      },
      {
        id: 'walk_noor', do: 'follow', who: 'noor', objective: 'Walk with Noor',
        route: ['peterson_door', 'noor_1', 'noor_2', 'noor_3', 'noor_end'], speed: 1.9,
        barks: [
          { at: 0.04, who: 'noor', text: 'My sister had a color for every chapter. I have her binders. They still smell like her desk.' },
          { at: 0.24, who: 'noor', text: 'She called last night to ask what my plan was. I said my plan was dinner.' },
          { at: 0.44, who: 'you', text: 'What would you do if she’d gone somewhere else?' },
          { at: 0.56, who: 'noor', text: 'I’d draw. For textbooks. There are people whose whole job is a really good drawing of a kidney.' },
          { at: 0.8, who: 'noor', text: 'That’s stupid. Is it stupid? Don’t answer while we’re walking.' },
        ],
      },
      {
        id: 'advice', do: 'talk', who: 'noor', objective: 'Give Noor an answer',
        cast: [{ who: 'noor', at: 'noor_end' }],
        scene: [
          ['noor', 'Okay. We’ve stopped. Is it stupid?'],
          { choose: [
            { say: 'Draw the kidneys. I mean it.', set: { noor_path: 'draw' }, then: [
              ['noor', 'You can’t just say it like that. People have to work up to it.'],
              ['noor', '...There’s a drawing class in winter. I may have it open in a tab.'],
            ] },
            { say: 'Finish the year, then decide.', set: { noor_path: 'stay' }, then: [
              ['noor', 'That’s so reasonable. I wanted you to be dramatic.'],
              ['noor', 'Okay. June. I’ll put “be dramatic” in the calendar for June.'],
            ] },
          ] },
          ['noor', 'Go play your tape. June has texted me eleven times and I don’t remember giving her my number.'],
        ],
      },
      {
        id: 'tape_four', do: 'talk', who: 'june', objective: 'Play tape four with June',
        cast: [{ who: 'june', at: 'student_center', pose: 'idle' }, { who: 'noor', at: null }],
        scene: [
          ['june', 'This one’s different. There’s no intro. It just starts.'],
          ['marina', 'You said you’d tell them it was yours.'],
          ['skip', 'The ship leaves Sunday. If I go in there, there’s no ship.'],
          ['marina', 'It’s my name on the equipment form, Skip. It’s my scholarship.'],
          ['skip', 'They won’t do anything. It’s a radio show.'],
          ['marina', 'Turn that off.'],
          ['narrator', 'Click. Then twenty-six minutes of nothing. June lets all of it play.'],
          ['june', 'He got on the ship.'],
          ['you', 'And she took the blame.'],
          ['june', 'Somebody out there knows what happened to Marina. I’m going to find her.'],
        ],
        set: { heard_fight: true },
      },
    ],
  },
];
