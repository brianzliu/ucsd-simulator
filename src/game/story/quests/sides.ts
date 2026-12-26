import type { Quest } from '../types';

export const SIDE_QUESTS: readonly Quest[] = [
  {
    id: 'backwards', kind: 'side', title: 'Backwards',
    summary: 'Bram has to give the tour walking backwards. He’d like someone to catch his mistakes, and possibly him.',
    if: 'quest:move_in', giver: { who: 'bram', at: 'tour_start', pose: 'wave' },
    reward: { cash: 60, gpa: 0.02 },
    steps: [
      {
        id: 'ask', do: 'talk', who: 'bram', objective: 'Talk to Bram',
        scene: [
          ['bram', 'You! Perfect. My first tour’s in an hour, and I’ve got to do it walking backwards. It’s in the contract.'],
          ['bram', 'Walk with me. If I’m about to hit a stone, say “stone.” If I get a fact wrong, say that instead.'],
        ],
      },
      {
        id: 'tour', do: 'follow', who: 'bram', objective: 'Walk with Bram',
        route: ['tour_start', 'tour_1', 'tour_2', 'tour_3'], speed: 1.7,
        barks: [
          { at: 0.05, who: 'bram', text: 'On your left, Library Walk! On your right... also Library Walk!' },
          { at: 0.3, who: 'bram', text: 'Behind you, Geisel Library, named after Dr. Seuss, who was a real doctor of... no. He wasn’t. Scratch that.' },
          { at: 0.55, who: 'you', text: 'Stone.' },
          { at: 0.6, who: 'bram', text: 'Ow. Thank you.' },
          { at: 0.8, who: 'bram', text: 'Okay, quiz me. No, I’ll quiz you. That’s how teaching works.' },
        ],
      },
      {
        id: 'quiz', do: 'talk', who: 'bram', objective: 'Take Bram’s quiz',
        cast: [{ who: 'bram', at: 'tour_3' }],
        scene: [
          ['bram', 'How many floors in the library? People always say eight.'],
          { choose: [
            { say: 'There’s no way to know. They skip one.', then: [['bram', 'The mystery third floor! It’s a real thing people say! I’m using that.']] },
            { say: 'Eight, then.', then: [['bram', 'Confident! Boring! But confident!']] },
          ] },
          ['bram', 'Last one. The first stone on this walk. What year is it?'],
          { choose: [
            { say: '1960.', again: true, then: [['bram', 'That’s when the campus was founded, I think? Nobody had graduated yet. Try again.']] },
            { say: '1967.', then: [['bram', 'YES. Oh, you’re good. Do you want this lanyard? I’ve got forty.']] },
            { say: '1994.', again: true, then: [['bram', 'You really like that one. No. Go earlier.']] },
          ] },
        ],
      },
    ],
  },
  {
    id: 'boba', kind: 'side', title: 'Half Ice',
    summary: 'Noor is studying and can’t leave the building. The ice, sadly, can.',
    if: 'quest:roommates', giver: { who: 'noor', at: 'tioga_door', pose: 'phone' },
    reward: { cash: 70 },
    steps: [
      {
        id: 'ask', do: 'talk', who: 'noor', objective: 'Talk to Noor',
        scene: [
          ['noor', 'I’ve told myself I can’t go outside until chapter six.'],
          ['you', 'What chapter are you on?'],
          ['noor', 'Two. Can you get me a brown sugar milk tea from Price Center? Half ice, or it’s just cold soup by the time it’s here.'],
        ],
      },
      { id: 'order', do: 'look', objective: 'Pick up the drink at Price Center', spots: [{ id: 'order', at: 'price_plaza', prompt: 'Collect the order', scene: [
        ['narrator', 'Order for “NEWER.” You decide not to correct them.'],
      ] }] },
      { id: 'rush', do: 'run', objective: 'Get back to Tioga before the ice melts', route: ['price_plaza', 'boba_1', 'boba_2', 'tioga_door'], seconds: 100, modes: ['skateboard', 'scooter'] },
      {
        id: 'deliver', do: 'talk', who: 'noor', objective: 'Hand over the drink', cast: [{ who: 'noor', at: 'tioga_door' }],
        scene: [
          ['noor', 'There’s still ice. There’s actual ice in it.'],
          ['noor', 'I’m on chapter two. I reorganized my pens. This is the only good thing that’s happened today.'],
          ['noor', 'Why does it say “NEWER”?'],
        ],
      },
    ],
  },
  {
    id: 'one_line', kind: 'side', title: 'One Line',
    summary: 'Dez has been trying to ride from the library to the Bear without putting a foot down since his first year.',
    if: 'quest:side_a', giver: { who: 'dez', at: 'mall_top', pose: 'lean' },
    reward: { cash: 90 },
    steps: [
      {
        id: 'ask', do: 'talk', who: 'dez', objective: 'Talk to Dez',
        scene: [
          ['dez', 'Library to the Bear. One line, no feet. I’ve tried it four hundred times.'],
          ['you', 'What goes wrong?'],
          ['dez', 'I start thinking about what I’ll do after I land it.'],
          ['dez', 'You go. You don’t have any history with it.'],
        ],
      },
      { id: 'line', do: 'run', objective: 'Ride the line to the Bear', route: ['mall_top', 'line_1', 'line_2', 'line_3', 'bear_front'], seconds: 50, modes: ['skateboard'] },
      {
        id: 'landed', do: 'talk', who: 'dez', objective: 'Talk to Dez at the Bear', cast: [{ who: 'dez', at: 'bear_side', pose: 'cheer' }],
        scene: [
          ['dez', 'You did it. First try. That’s so rude.'],
          { choose: [
            { say: 'Your turn.', then: [['dez', 'Nah. ...Yeah. Tomorrow. Don’t come. If you come I’ll think about it.']] },
            { say: 'Four hundred tries is a lot of afternoons.', then: [['dez', 'They were good afternoons, though. That’s the thing nobody puts on a transcript.']] },
          ] },
        ],
      },
    ],
  },
  {
    id: 'dead_air', kind: 'side', title: 'Dead Air',
    summary: 'June needs a minute of nothing from three different places. She says every nothing is different.',
    if: 'quest:side_a', giver: { who: 'june', at: 'student_center', pose: 'lean' },
    reward: { cash: 80, gpa: 0.02 },
    steps: [
      {
        id: 'ask', do: 'talk', who: 'june', objective: 'Talk to June',
        scene: [
          ['june', 'I need room tone. The sound of a place when nobody’s talking. Hold this and don’t move. Don’t even swallow.'],
          ['you', 'Where?'],
          ['june', 'The eucalyptus. The big plaza at Revelle. And the theatre district, because it always sounds like something’s about to start.'],
        ],
      },
      { id: 'grove', do: 'listen', at: 'grove', seconds: 10, sound: 'wind', objective: 'Record ten seconds in the eucalyptus grove', after: [['narrator', 'Leaves like a radio between stations. One crow, with opinions.']] },
      { id: 'revelle', do: 'listen', at: 'revelle_plaza', seconds: 10, sound: 'water', objective: 'Record ten seconds at Revelle Plaza', after: [['narrator', 'Footsteps, far apart. Someone laughs on a balcony and then doesn’t.']] },
      { id: 'theatre', do: 'listen', at: 'theatre', seconds: 10, sound: 'wind', objective: 'Record ten seconds in the Theatre District', after: [['narrator', 'A door. A pause. Nobody comes through it. June was right.']] },
      {
        id: 'back', do: 'talk', who: 'june', objective: 'Take the recordings to June', cast: [{ who: 'june', at: 'student_center' }],
        scene: [
          ['june', 'Oh, that’s beautiful. That’s so empty.'],
          ['june', 'You swallowed at nine seconds in Revelle.'],
          ['june', 'I’m keeping it.'],
        ],
      },
    ],
  },
  {
    id: 'condition_reports', kind: 'side', title: 'Condition Reports',
    summary: 'Ines is behind on her paperwork. Three sculptures, three photos, no thumbs.',
    if: 'quest:two_fences', giver: { who: 'ines', at: 'v_path' },
    reward: { cash: 110, gpa: 0.03 },
    steps: [
      {
        id: 'ask', do: 'talk', who: 'ines', objective: 'Talk to Ines',
        scene: [
          ['ines', 'Do you have a phone and a free hour? I’m supposed to photograph everything each quarter and it’s week five.'],
          ['ines', 'From the front, all of it in frame. The bird, the Bear, and the little house. If there’s a new spider, I need the spider.'],
        ],
      },
      { id: 'bird', do: 'photo', objective: 'Photograph the Sun God', subject: 'sun_god', height: 5, from: 'sungod_lawn', radius: 14, hint: 'Too close, or off to the side. Try it from the lawn, face on.' },
      { id: 'bear', do: 'photo', objective: 'Photograph the Bear', subject: 'bear', height: 3.6, from: 'bear_photo', radius: 9, hint: 'She wants all of it. Step back into the courtyard.' },
      { id: 'house', do: 'photo', objective: 'Photograph the house on Jacobs Hall', subject: 'fallen_star', height: 26, from: 'house_photo', radius: 14, hint: 'You can’t see the house properly from here. Try from the mall to the south.' },
      {
        id: 'back', do: 'talk', who: 'ines', objective: 'Bring the photos to Ines', cast: [{ who: 'ines', at: 'v_path' }],
        scene: [
          ['ines', 'These are good. There’s a frisbee on the bird.'],
          ['you', 'Is that bad?'],
          ['ines', 'It’s in the report as “adornment, temporary.” It’s been temporary since 1983.'],
          ['ines', 'My dad had a photo like this one. Same angle. I never figured out where he was standing.'],
        ],
      },
    ],
  },
  {
    id: 'raccoons', kind: 'side', title: 'The Raccoon Census',
    summary: 'Tuck believes there are three raccoons. His supervisor believes there are none. It’s a budget issue.',
    if: 'quest:meter', giver: { who: 'tuck', at: 'price_board', pose: 'lean' },
    reward: { cash: 90 },
    steps: [
      {
        id: 'ask', do: 'talk', who: 'tuck', objective: 'Talk to Tuck',
        scene: [
          ['tuck', 'You did all right with the grate. Want a real job?'],
          ['tuck', 'Three raccoons. I call them Monday, Tuesday and Doug. I need somebody else to say they saw them, on paper.'],
          ['you', 'When?'],
          ['tuck', 'After nine. They’re not morning people.'],
        ],
      },
      { id: 'night', do: 'wait', at: 'price_board', from: 21, to: 4, radius: 14, objective: 'Wait at Price Center until after nine' },
      {
        id: 'count', do: 'look', objective: 'Check Tuck’s three spots for raccoons',
        spots: [
          { id: 'monday', at: 'raccoon_1', prompt: 'Look behind the wall', scene: [['narrator', 'Two green dots. A bagel, held in both hands, like a steering wheel. That’s Monday.']] },
          { id: 'tuesday', at: 'raccoon_2', prompt: 'Look under the steps', scene: [['narrator', 'Something with a tail is trying to open a bike lock. It’s closer than you’d like. Tuesday.']] },
          { id: 'doug', at: 'raccoon_3', prompt: 'Shine your phone at the hedge', scene: [['narrator', 'He’s enormous. He doesn’t run. He looks at you the way a professor looks at a late essay. Doug.']] },
        ],
      },
      {
        id: 'back', do: 'talk', who: 'tuck', objective: 'Report to Tuck', cast: [{ who: 'tuck', at: 'price_board', pose: 'lean' }],
        scene: [
          ['you', 'All three. Doug looked disappointed in me.'],
          ['tuck', 'He’s like that. Sign here. And here. Under “species,” just put “raccoon,” don’t get clever.'],
          ['tuck', 'You know Dunleavy feeds Doug? Thirty-two years of tickets, and she cuts the crusts off for a raccoon.'],
        ],
      },
    ],
  },
  {
    id: 'six_am', kind: 'side', title: 'Fourteen Point One',
    summary: 'Dr. Whitlow has a cold and forty-odd years of unbroken readings. He needs a pair of legs.',
    if: 'quest:tide_log', giver: { who: 'whitlow', at: 'pier_gate' },
    reward: { cash: 120, gpa: 0.05 },
    steps: [
      {
        id: 'ask', do: 'talk', who: 'whitlow', objective: 'Talk to Dr. Whitlow',
        scene: [
          ['whitlow', 'I’ve got a cold. I’m not walking the pier with a cold. You are.'],
          ['whitlow', 'Six in the morning, halfway along. Hold still until the thermometer settles. People never hold still.'],
        ],
      },
      { id: 'dawn', do: 'wait', at: 'pier_deck', from: 6, to: 8, radius: 9, objective: 'Be on the pier at six in the morning' },
      { id: 'reading', do: 'listen', at: 'pier_deck', seconds: 12, radius: 6, sound: 'water', objective: 'Hold still for the reading' },
      {
        id: 'sum', do: 'code', at: 'pier_locker', objective: 'Enter the reading in the log', prompt: 'Write in the log',
        label: 'The bucket reads 14.6. The thermometer runs 0.5 high. Tenths, no decimal point', answer: '141',
        hints: ['Take the error off first: 14.6 minus 0.5.', 'Fourteen point one, written as 141.'],
      },
      {
        id: 'back', do: 'talk', who: 'whitlow', objective: 'Tell Dr. Whitlow', cast: [{ who: 'whitlow', at: 'pier_gate' }],
        scene: [
          ['whitlow', 'Fourteen point one. Same as the day you stood in it.'],
          ['you', 'So nothing changed.'],
          ['whitlow', 'My dear child, that’s one of the results.'],
          ['whitlow', 'Put your initials by it. No, properly. Someone may want to know who you were.'],
        ],
      },
    ],
  },
  {
    id: 'grace_period', kind: 'side', title: 'Grace Period',
    summary: 'Officer Dunleavy has three tickets she’d like taken back. She can’t be seen doing it.',
    if: 'quest:rocks', giver: { who: 'marge', at: 'hopkins_door' },
    reward: { cash: 120, gpa: 0.02 },
    steps: [
      {
        id: 'ask', do: 'talk', who: 'marge', objective: 'Talk to Officer Dunleavy',
        scene: [
          ['marge', 'I wrote three tickets this morning and I was in a mood. They weren’t wrong. They were just mean.'],
          ['you', 'So void them.'],
          ['marge', 'I’ve got a reputation. You go and lift them. If anybody asks, it was the wind.'],
        ],
      },
      {
        id: 'lift', do: 'look', objective: 'Take back the three tickets',
        spots: [
          { id: 'one', at: 'fix_1', prompt: 'Lift the ticket', scene: [['narrator', 'Scooter, four minutes over. There’s a child’s helmet on the handlebar.']] },
          { id: 'two', at: 'fix_2', prompt: 'Lift the ticket', scene: [['narrator', 'A bike chained to a railing. In the comments box: “I KNOW. BUT STILL.”']] },
          { id: 'three', at: 'fix_3', prompt: 'Lift the ticket', scene: [['narrator', 'A cart belonging to facilities. The violation is “TUCK.”']] },
        ],
      },
      {
        id: 'back', do: 'talk', who: 'marge', objective: 'Report to Officer Dunleavy', cast: [{ who: 'marge', at: 'hopkins_door' }],
        scene: [
          ['marge', 'All three?'],
          ['you', 'All three. Though I think Tuck deserved his.'],
          ['marge', 'He did. Give me that one back.'],
        ],
      },
    ],
  },
];
