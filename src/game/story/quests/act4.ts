import type { Quest } from '../types';

export const ACT_FOUR: readonly Quest[] = [
  {
    id: 'not_for_air', kind: 'main', act: 4, title: 'Not for Air', checkpoint: true,
    summary: 'One tape left, unplayed. Everybody has an idea what should happen to it, and Ines has asked you.',
    if: 'quest:rocks',
    when: { label: 'Week 5, Friday', hour: 15 },
    reward: { cash: 100 },
    steps: [
      {
        id: 'ask_june', do: 'talk', who: 'june', objective: 'Hear June out at the Student Center',
        cast: [{ who: 'june', at: 'student_center', pose: 'idle' }, { who: 'noor', at: 'sungod_side' }, { who: 'dez', at: 'v_path', pose: 'lean' }, { who: 'ines', at: 'sungod_edge' }],
        scene: [
          ['june', 'Sun God festival’s tomorrow. The station gets the big speakers for one hour. The whole campus, one hour.'],
          { if: 'told_june', then: [
            ['june', 'They threw her out for something she didn’t do. If he owns up on that tape, everyone should hear it. Everyone.'],
          ], else: [
            ['june', 'I still don’t know who she is. But if he says it was his fault, on tape, then that fixes it. Doesn’t it?'],
          ] },
          ['june', 'And yes, I need it. I’m not going to pretend I don’t need it.'],
        ],
      },
      {
        id: 'ask_dez', do: 'talk', who: 'dez', objective: 'Ask Dez what he thinks',
        scene: [
          ['dez', 'I’ve got one class left. Did I tell you? One. I’ve had one class left for a year.'],
          ['you', 'Why don’t you take it?'],
          ['dez', 'Because then it’s done, and it was whatever it was.'],
          ['dez', 'She got stuck one class short and it wasn’t even her idea. I’m doing it on purpose. That’s kind of messed up.'],
          ['dez', 'I don’t know, man. Ask her. That’s what I’d want. For someone to ask.'],
        ],
      },
      {
        id: 'ask_noor', do: 'talk', who: 'noor', objective: 'Ask Noor what she thinks',
        scene: [
          ['noor', 'I made a table. Pros on the left.'],
          ['you', 'What does it say?'],
          { if: 'noor_path=draw', then: [
            ['noor', 'It says it isn’t a table sort of question. Also I drew a gull on it. The drawing class is going to be a problem for me.'],
          ], else: [
            ['noor', 'It says forty-one points to thirty-eight. And then I felt sick, so I don’t think it’s a table sort of question.'],
          ] },
          ['noor', 'The label says “not for air.” He wrote that. But he also kept it for thirty years instead of mailing it.'],
        ],
      },
      {
        id: 'decide', do: 'talk', who: 'ines', objective: 'Decide what happens to the last tape',
        scene: [
          ['ines', 'Here it is. “For Marina. Not for air.” It’s his handwriting. I keep checking.'],
          ['ines', 'I can’t be the one to pick. I want to hear it too much. So you’re it.'],
          { choose: [
            { say: 'Play it tomorrow. Everyone should know what she took on.', set: { plan: 'air' }, then: [
              ['ines', 'All of it? In front of everybody?'],
              ['you', 'They punished her in public.'],
              ['ines', '...Okay. Take it to June before I think.'],
            ] },
            { say: 'It’s hers. We give it to her, and nobody else hears it.', set: { plan: 'quiet' }, then: [
              ['ines', 'June’s going to be so angry.'],
              ['you', 'Yes.'],
              ['ines', 'He used to go to the pier when he couldn’t sleep. Lowest tide’s a bit after five tomorrow.'],
            ] },
            { say: 'We ask her first. Then we do whatever she says.', if: ['owned_up', '!told_june'], set: { plan: 'ask' }, then: [
              ['ines', 'And if she says no?'],
              ['you', 'Then it’s no. But I think she’ll talk to me. I told her the truth once.'],
              ['ines', 'That’s your whole plan? You told a parking officer the truth once?'],
              ['you', 'It’s a short list.'],
            ] },
          ] },
        ],
      },
    ],
  },
  {
    id: 'on_the_air', kind: 'main', title: 'On the Air',
    summary: 'The station has the big speakers for one hour. Get the tape on, and get it heard.',
    if: ['quest:not_for_air', 'plan=air'],
    when: { label: 'Sun God festival, Saturday', hour: 19.4 },
    reward: { cash: 200, gpa: 0.05 },
    steps: [
      {
        id: 'cables', do: 'talk', who: 'june', objective: 'Bring June the tape',
        cast: [{ who: 'june', at: 'student_center', pose: 'phone' }],
        scene: [
          ['june', 'Give me the bad news first. The bad news is three of the speaker feeds are dead.'],
          ['you', 'What’s the good news?'],
          ['june', 'I hadn’t got that far. Muir, the library, and Price Center. There’s a reset on each one. We’re on in four minutes.'],
          ['you', 'I’ve got a scooter.'],
          ['june', 'Then why are you still here?'],
        ],
      },
      {
        id: 'feeds', do: 'run', objective: 'Reset the speaker feeds before the show',
        route: ['student_center', 'sungod_edge', 'lead_trees', 'geisel_front', 'price_board', 'sungod_lawn'], seconds: 115, modes: ['scooter', 'skateboard'],
      },
      {
        id: 'broadcast', do: 'talk', who: 'june', objective: 'Give June the signal',
        cast: [{ who: 'june', at: 'sungod_edge', pose: 'cheer' }, { who: 'ines', at: 'sungod_side' }, { who: 'dez', at: 'sungod_lawn', pose: 'cheer' }, { who: 'noor', at: 'v_path' }, { who: 'marge', at: 'v_aligned' }],
        scene: [
          ['june', 'Good evening. This is a pirate show from 1994, and it’s thirty-odd years late. Here’s Skip.'],
          ['skip', 'Marina. Margaret. It’s Sam. I’m somewhere off Guam and I’ve been sick on every instrument they own.'],
          ['skip', 'The transmitter was mine. I bought it, I wired it, I put your name on the form because your handwriting was nicer.'],
          ['skip', 'I said they wouldn’t do anything. I knew they would. I got on the boat anyway.'],
          ['skip', 'I’ve told the registrar in a letter. I haven’t sent the letter. I’m telling you so that one day I’ll have to.'],
          ['skip', 'You were the good half of it. This has been Low Tide.'],
          ['narrator', 'The lawn goes quiet, all the way back to the trees. At the edge of it, a woman in a parking vest takes off her hat.'],
        ],
      },
      {
        id: 'marge_after', do: 'talk', who: 'marge', objective: 'Go to Marge',
        scene: [
          ['marge', 'It said not for air.'],
          ['you', 'I know.'],
          ['marge', 'I’m so angry with you I could boot your whole family.'],
          ['narrator', 'Behind you people have started to clap. It spreads. She lets it, for a bit.'],
          ['marge', '...“Your handwriting was nicer.” The nerve of him.'],
          ['marge', 'Which one’s the daughter?'],
          ['narrator', 'You point. She puts her hat back on, straightens it, and goes.'],
        ],
      },
    ],
  },
  {
    id: 'low_water', kind: 'main', title: 'Low Water',
    summary: 'The lowest tide of the month is a little after five in the morning. Nobody will be there.',
    if: ['quest:not_for_air', 'plan=quiet'],
    when: { label: 'Sun God festival, before dawn', hour: 4.9 },
    reward: { cash: 200, gpa: 0.05 },
    steps: [
      {
        id: 'tell_her', do: 'talk', who: 'marge', objective: 'Meet Marge above Scripps Pier',
        cast: [{ who: 'marge', at: 'coast_1' }],
        scene: [
          ['marge', 'You left a parking ticket on my windshield.'],
          ['you', 'I wanted you to read it.'],
          ['marge', '“Violation: one tape, unclaimed. Pay at Scripps Pier, low water.” You didn’t cross your sevens.'],
          ['you', 'You came, though.'],
          ['marge', 'I came to dispute it. Walk.'],
        ],
      },
      {
        id: 'walk_down', do: 'follow', who: 'marge', objective: 'Walk down to the pier with her',
        route: ['coast_1', 'coast_2', 'coast_3', 'pier_gate'], speed: 1.8, leash: 12,
        barks: [
          { at: 0.05, who: 'marge', text: 'I haven’t been down here since. Thirty-three years. It’s a ten-minute drive.' },
          { at: 0.3, who: 'marge', text: 'We did the evening log off the end. He’d read the numbers in a horse-racing voice.' },
          { at: 0.6, who: 'you', text: 'Dr. Whitlow says you had the best sevens he ever saw.' },
          { at: 0.75, who: 'marge', text: 'Is that old goat still alive? Good. Good.' },
        ],
      },
      {
        id: 'handover', do: 'talk', who: 'marge', objective: 'Give her the tape',
        cast: [{ who: 'marge', at: 'pier_gate' }, { who: 'ines', at: 'pier_locker' }],
        scene: [
          ['marge', 'So that’s it. It’s smaller than I had it in my head.'],
          ['you', 'June lent me a player. She doesn’t know what for. She’s going to kill me.'],
          ['marge', 'Is that her? By the rail?'],
          ['you', 'That’s Ines. She hasn’t heard it either. She said it’s yours.'],
          ['narrator', 'Marge looks at the headphones for a while. Then she pulls the plug out, so it plays aloud.'],
          ['marge', 'Well, come here, then. He was your father.'],
        ],
      },
      {
        id: 'water', do: 'listen', at: 'pier_deck', seconds: 12, radius: 7, sound: 'water', objective: 'Give them some room. Watch the water',
        after: [
          ['narrator', 'You can’t hear the words from here. You can hear that it’s him, and that it goes on longer than you expected.'],
          ['narrator', 'Once, Marge laughs. It’s a bark, and it startles a gull.'],
          ['narrator', 'The tide turns. Nobody says so, but all three of you look up.'],
          { if: 'owned_up', then: [['marge', 'You. Short list. Get over here, there’s coffee.']],
            else: [['marge', 'You. Contact lens. Get over here, there’s coffee.']] },
        ],
      },
    ],
  },
  {
    id: 'two_mics', kind: 'main', title: 'Two Microphones',
    summary: 'You’re going to ask her. That’s the entire plan.',
    if: ['quest:not_for_air', 'plan=ask'],
    when: { label: 'Sun God festival, Saturday', hour: 16.5 },
    reward: { cash: 200, gpa: 0.05 },
    steps: [
      {
        id: 'ask_her', do: 'talk', who: 'marge', objective: 'Find Marge at the Gilman garage',
        cast: [{ who: 'marge', at: 'gilman_corner' }],
        scene: [
          ['marge', 'You’ve come to ask me something. You’ve been standing there rehearsing.'],
          ['you', 'It’s your tape. June wants to play it. Ines wants to know what’s on it. Nobody’s going to do anything unless you say so.'],
          ['marge', 'That’s it?'],
          ['you', 'That’s it.'],
          ['marge', 'Nobody asked, the first time. They had a meeting about me and I found out from a letter.'],
          ['marge', '...I’ll hear it. By myself, with the daughter. Then I’ll tell you what goes out.'],
          ['marge', 'And if it goes out, I’m reading my own half.'],
        ],
      },
      {
        id: 'walk_marge', do: 'follow', who: 'marge', objective: 'Walk Marge to the Student Center',
        route: ['gilman_corner', 'mics_1', 'mics_2', 'mics_3', 'mics_4', 'mics_5', 'mics_6', 'student_center'], speed: 2.1, leash: 12,
        barks: [
          { at: 0.03, who: 'marge', text: 'It was the Central Library then. No doctor’s name on it. Better name, if you ask me.' },
          { at: 0.18, who: 'marge', text: 'Skip wanted to call the show Radio Free La Jolla. I said, free from what? The parking?' },
          { at: 0.36, who: 'you', text: 'Are you nervous?' },
          { at: 0.42, who: 'marge', text: 'I’ve been shouted at by every professor on this campus. I’m not nervous. Is that the building?' },
          { at: 0.66, who: 'marge', text: 'What if I sound old?' },
          { at: 0.72, who: 'you', text: 'You sound exactly like her.' },
        ],
      },
      {
        id: 'mic_check', do: 'talk', who: 'june', objective: 'Introduce Marge to June',
        cast: [{ who: 'june', at: 'student_center_side', pose: 'idle' }, { who: 'marge', at: 'student_center' }, { who: 'ines', at: 'student_center_back' }],
        clock: { hour: 20, label: 'Eight o’clock' },
        scene: [
          ['june', 'It’s HER? You’ve been sitting on PARKING DUNLEAVY?'],
          ['you', 'She said I could tell you now.'],
          ['june', '...You asked her first. Okay. That’s. I wouldn’t have. Okay.'],
          ['june', 'You’re on in ten, Officer. We cut the middle, like you wanted. What do I call you?'],
          ['marge', 'Marina’s fine. Just for tonight.'],
        ],
      },
      {
        id: 'show', do: 'listen', at: 'student_center', seconds: 8, radius: 8, sound: 'tape', objective: 'Listen to the show',
        after: [
          ['skip', 'Good evening, whoever you are. This is Low Tide.'],
          ['marge', 'We’re allowed to be here.'],
          ['skip', 'The transmitter was mine. I put her name on the form because her handwriting was nicer.'],
          ['marge', 'It still is. Sam, you’re an idiot, and I waited in that office till five. I’d like that on the record.'],
          ['marge', 'There’s a bit more on this tape and you’re not getting it. That bit’s mine.'],
          ['marge', 'If you’re new: lesson one. When you’ve done something, go in and say it was you.'],
          ['marge', 'This has been Low Tide. Mind the rocks.'],
          ['narrator', 'Out on the lawn, four thousand people go quiet, and then they don’t.'],
        ],
      },
    ],
  },
  {
    id: 'start_here', kind: 'main', title: 'Start Here',
    summary: 'A blank tape, a yellow envelope, and a long row of stones.',
    if: ['quest:not_for_air'],
    when: { label: 'Week 0, one year on', hour: 9.5 },
    reward: { cash: 250, gpa: 0.1 },
    steps: [
      {
        id: 'blank', do: 'talk', who: 'noor', objective: 'Meet Noor at the north end of Library Walk',
        cast: [{ who: 'noor', at: 'walk_north' }],
        scene: [
          ['noor', 'June found one blank tape in the whole of San Diego County. She says don’t waste it.'],
          ['you', 'What did I even say on it? I can’t remember.'],
          ['noor', 'You talked for nine minutes. You said:'],
          { choose: [
            { say: '“Nobody knows what they’re doing. Ask anyway.”', set: { message: 'ask' } },
            { say: '“If it’s your fault, say so. It gets lighter.”', set: { message: 'honest' } },
            { say: '“Get lost on purpose at least once a week.”', set: { message: 'lost' } },
          ] },
          ['noor', 'It was good. You breathed into the microphone a lot, but it was good.'],
          ['noor', 'So. Which stone?'],
        ],
      },
      {
        id: 'hide', do: 'look', objective: 'Choose a stone to leave the tape under', need: 1,
        spots: [
          { id: 's1994', at: 'stone_1994', prompt: 'Leave it under 1994', radius: 2.6, scene: [
            ['narrator', 'Same stone. Same corner. The old tape left a yellow mark, and yours fits right over it.'], { set: { stone: '1994' } },
          ] },
          { id: 's2030', at: 'stone_2030', prompt: 'Leave it under 2030', radius: 2.6, scene: [
            ['narrator', 'Your own stone. The number doesn’t look made up any more.'], { set: { stone: '2030' } },
          ] },
          { id: 's2031', at: 'stone_2031', prompt: 'Leave it under 2031', radius: 2.6, scene: [
            ['narrator', 'The new kids’ stone. Someone’s going to stand here today because Bram told them it’s tradition.'], { set: { stone: '2031' } },
          ] },
        ],
      },
      {
        id: 'bram_again', do: 'talk', who: 'bram', objective: 'Say hello to Bram',
        cast: [{ who: 'bram', at: 'walk_middle', pose: 'wave' }, { who: 'noor', at: null }],
        scene: [
          ['bram', 'Hi! Welcome! Are you a new... oh, it’s you.'],
          ['you', 'How many facts this year?'],
          ['bram', 'Ten. I’ve added one about a pirate radio station. I don’t know if it’s true, but the parents love it.'],
          ['narrator', 'Behind him a kid with a brand-new lanyard has stopped by the stones. They’re looking at something yellow.'],
        ],
      },
      {
        id: 'end', do: 'ending', objective: 'The end',
        endings: [
          {
            id: 'air', if: 'plan=air', title: 'On the Air',
            lines: [
              'The whole campus heard it. By Monday there was a petition, and by June there was a letter with a real signature.',
              'Marge didn’t speak to you for two weeks. Then she gave you a ticket, and on the back it said thank you, more or less.',
              'She finished her last course that summer. When she walked, the class of 1994 stood up. There were eleven of them, and they were very loud.',
              'June got into every program she applied to. The recording of the crowd going quiet is the best four seconds she’s ever made.',
              { if: 'promised_marge', text: 'You’d told Marge you would keep her name out of it. She brings it up every time she sees you.' },
              { if: 'noor_path=draw', text: 'Noor drew the poster. It’s a gull in a parking vest. People keep stealing it.' },
              { if: 'noor_path=stay', text: 'Noor put “be dramatic” in the calendar for June, and then changed majors on the exact date.' },
              'Dez took the class. He got a B. He’s telling everyone.',
            ],
          },
          {
            id: 'quiet', if: 'plan=quiet', title: 'Low Water',
            lines: [
              'Nobody else ever heard the last tape. Three people know what’s on it, and you aren’t one of them.',
              'Marge and Ines have breakfast on Thursdays. Dr. Whitlow has started coming. He says it’s for the coffee.',
              { if: 'told_june', text: 'June knew the name, and she sat on it. She says it’s the hardest thing she’s ever not done.' },
              { if: '!told_june', text: 'June never got her ending. She was furious for a month.' },
              'She made a piece about three lead trees instead. It’s eleven minutes long and hardly anyone talks in it. It got her in.',
              { if: 'noor_path=draw', text: 'Noor has a kidney in print. She’s framed it. It’s over her desk.' },
              { if: 'noor_path=stay', text: 'Noor finished the year, exactly as planned, and then got on a train without telling anyone where. She was back by dinner.' },
              'In the fall there were new yellow envelopes on campus. The typing had crossed sevens.',
            ],
          },
          {
            id: 'both', if: 'plan=ask', title: 'Two Microphones',
            lines: [
              'You asked, and she said yes to some of it. It turned out that was allowed.',
              'Low Tide is on the air again, Thursdays at ten, with a license. Marge hosts. She doesn’t take requests.',
              'She’s one course short of a degree and in no rush. She says she likes having something on the calendar.',
              'Ines sits in on the board. She’s got her father’s timing, and nobody’s told her, because she’d get self-conscious.',
              'June’s documentary has a gap of forty seconds in the middle, and a title card that says THAT BIT’S HERS. It’s the part everyone talks about.',
              { if: 'noor_path=draw', text: 'Noor draws the show’s stickers. There’s one on every meter on campus. Marge says she doesn’t know who’s doing it.' },
              { if: 'noor_path=stay', text: 'Noor runs the show’s schedule. There are colors. Everyone’s afraid of it.' },
              'Dez signed up for his last class. Then, because somebody asked him to, he went to it.',
            ],
          },
        ],
      },
    ],
  },
];
