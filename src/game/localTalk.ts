/** What the people at the gliderport and on Black's Beach say. The panel, the prompts and the online chat live in `npcChat.ts` and the HUD. */
import type { CampusKind, LocalKind, LocomotionMode, PedestrianState } from '../types/game';
import { CAMPUS_SHARED, CAMPUS_VOICES, isCampusKind } from './campusTalk';

export type { LocalKind };

/** A question the player can put, words that count as asking it, and answers. `dark` replaces them after sunset. */
export interface Exchange { ask: string; keys?: RegExp; say: readonly string[]; dark?: readonly string[] }

export interface Voice {
  label: string;
  /** Shown after the label: a home town, a trade or how long they have come here. */
  from: readonly string[];
  /** The same for people with gray hair. */
  older?: readonly string[];
  personality: string;
  greet: readonly string[];
  talk: readonly Exchange[];
  /** For anything nobody has an answer to. */
  other: readonly string[];
}

const NO_FLYING = [
  'We’re done for the day. Nobody launches in the dark. Come back around midday, when the sea breeze fills in.',
  'Flying stops at sunset. I’m only packing up slowly because the sky is worth it.',
];

const COAST: Record<Exclude<LocalKind, CampusKind>, Voice> = {
  pilot: {
    label: 'Paraglider pilot',
    from: ['Encinitas', 'Clairemont', 'Leucadia', 'flying since college', 'Ocean Beach'],
    personality: 'Calm paraglider pilot sorting out a wing on the launch lawn. Watches the windsock while talking. Careful, dry, happy to explain.',
    greet: [
      'Mind the lines, please. They’re thinner than they look and I’ve just untangled them.',
      'Give me one second, I’m counting risers. Okay. Hi.',
      'You can stand there. Just not behind the wing, because it comes up fast.',
      'I’m waiting for that sock to stop twitching. Then I’m off.',
      'Preflight. Helmet, leg straps, chest strap, reserve pin. I say it out loud every time.',
    ],
    talk: [
      { ask: 'What are you waiting for?', keys: /wait|condition|wind|sock|launch|take ?off/, say: [
        'A steady westerly. The sea breeze hits the cliff, has nowhere to go but up, and we ride that. If it’s gusty or coming in crossed, I sit down and eat a burrito.',
        'Watch the windsock. Straight in and half full is lovely. When it swings north or snaps about, I stay on the grass.',
      ], dark: NO_FLYING },
      { ask: 'How long can you stay up?', keys: /how long|stay up|hours|land/, say: [
        'As long as the breeze holds. Two hours is a normal afternoon. My hands get cold before the lift quits.',
        'If the lift is good I land back up here on the lawn. If it dies, I land on the beach and carry everything up the trail. That teaches you to read the wind.',
      ] },
      { ask: 'Isn’t it scary, stepping off the edge?', keys: /scar(y|ed)|afraid|danger|safe|edge|fear/, say: [
        'You don’t step off, really. The wing is already flying above your head and you walk until your feet stop touching. The first time is loud in your head. After that it’s quiet.',
        'I’m scared of being in a hurry. The cliff is fine. People get hurt when they skip the boring checks.',
      ] },
      { ask: 'Can anyone just turn up and fly?', keys: /anyone|licen|rating|rule|allowed|permit|visit/, say: [
        'No. You check in at the office before you unpack anything. Visiting paraglider pilots need a P3 rating and fifty hours. Everyone else can book a tandem or a lesson.',
        'It’s a regulated site and the flight director has the last word. With paragliders, hang gliders and model planes on one ridge, that’s a good thing.',
      ] },
      { ask: 'What do you see from up there?', keys: /you see|view|whale|look like/, say: [
        'Scripps Pier to the south, the golf course to the north, and the whole campus behind you. In winter I’ve looked straight down on gray whales.',
        'Leopard sharks in the shallows, some summers. And everybody on the trail, wishing they had taken the road.',
      ] },
      { ask: 'What does all this gear weigh?', keys: /gear|weigh|heavy|cost|expens|wing|bag/, say: [
        'About forty pounds with the harness and the reserve. It all goes in that pack. Mostly it’s nylon and very expensive string.',
        'The wing is maybe twelve pounds of cloth. You buy a new one when the fabric goes porous, and then you don’t buy anything else that year.',
      ] },
    ],
    other: ['Hm. Ask me in the air, I think better there.', 'I couldn’t tell you. I know wind, coffee and about four knots.', 'Sorry, half my head is on that windsock. Say again?'],
  },
  hang_pilot: {
    label: 'Hang glider pilot',
    from: ['Vista', 'El Cajon'],
    older: ['flying since 1981'],
    personality: 'Old-school hang glider pilot, proud of the site’s history, amused by paragliders.',
    greet: ['Careful of the nose wires. She’s parked nose down so the breeze can’t steal her.', 'Everybody photographs the paragliders. This one’s a hang glider. You lie down and fly like a bird, not like a man in a chair.'],
    talk: [
      { ask: 'What’s the difference from a paraglider?', keys: /differ|paraglid/, say: ['This has a frame, so it holds its shape and goes faster. A paraglider fits in a backpack. That’s the whole argument, and it’s been going on since the eighties.', 'I steer by shifting my weight on the bar. They pull strings. Both work. Mine looks better.'] },
      { ask: 'How old is this place?', keys: /how old|histor/, say: ['Gliders have flown off this cliff since 1930. It’s on the National Register of Historic Places. In the war it was an Army camp and nobody soared at all.', 'Woody Brown landed back on top of the cliff here in 1936. First to do it. Before that you came down on the beach.'] },
      { ask: 'Is it hard to land up here?', keys: /\bland|hard|difficult/, say: ['It’s the hard part. You come round behind the lawn, bleed off speed, and flare at the right half second. Too early and you drop. Too late and you eat grass.', 'The lift that keeps you up doesn’t want to let you down. You have to fly back out of it and be firm.'] },
      { ask: 'What wind do you need?', keys: /wind|condition|weather|breeze/, say: ['More than they do. I like a solid westerly, fifteen or so, straight up the face. When the paragliders pack up, I start smiling.', 'Smooth and off the ocean. That’s why people love Torrey. There’s nothing out there to make it bumpy until Hawaii.'], dark: NO_FLYING },
      { ask: 'Do you drive around with that?', keys: /drive|\bcar\b|carry|fold|transport/, say: ['It folds into an eighteen foot tube that lives on my roof rack. I’ve been asked if it’s a kayak in every parking lot in the county.', 'Twenty minutes to rig, fifteen to put away. My wife times me.'] },
    ],
    other: ['That’s before my time. Ask the photos on the shop wall.', 'You’d better ask in the shop. I just fly the thing.'],
  },
  landed_pilot: {
    label: 'Pilot, just landed',
    from: ['Point Loma', 'Escondido'],
    personality: 'Paraglider pilot who ran out of lift, landed on the sand and is putting off the climb back up.',
    greet: ['Don’t say it. Yes, I meant to land at the top.', 'I’m texting the others that I’m fine. They’re texting back laughing.'],
    talk: [
      { ask: 'What happened?', keys: /happen|why|wrong|okay|alright/, say: ['The breeze went soft and I was too far south to get back. So you pick a clear bit of sand, turn into the wind and make it look deliberate.', 'I followed a pelican. Pelicans know where the lift is, except that one.'] },
      { ask: 'So how do you get back up?', keys: /back up|trail|climb|walk/, say: ['On foot, up the trail, with the wing on my back. Three hundred feet. I’ll have opinions about it for a week.', 'The steep trail is shorter. The paved road by La Jolla Farms is kinder, but then I’m a mile from my car.'] },
      { ask: 'Does this happen a lot?', keys: /often|a lot|usual/, say: ['To everyone, once a season. Anyone who says otherwise is new or lying.', 'Less than it used to. You learn to turn back while you’re still higher than feels necessary.'] },
      { ask: 'Is it hard to land on a beach?', keys: /hard|land|beach|sand/, say: ['The sand is soft and it’s flat. The people are the hard part. They wave, but they don’t move.', 'Dry sand is the best runway there is. Just keep the wing out of the wash, because wet cloth weighs a ton.'] },
    ],
    other: ['Ask me when I’ve got my breath back.', 'No idea. I’m looking at that trail and thinking about my knees.'],
  },
  student_pilot: {
    label: 'Student pilot',
    from: ['day three of lessons', 'a nurse from Santee', 'learning to paraglide', 'an accountant from Poway'],
    personality: 'Adult learning to paraglide, on a day off work. Nervous, thrilled and repeating the instructor’s advice.',
    greet: ['Hi! I’m not allowed to touch anything until my instructor says so.', 'I’ve run up and down this lawn eleven times today. I have not left the ground. It’s wonderful.', 'If I look calm, that’s the helmet.', 'I’m listening. Well, I’m supposed to be listening to them, but hi.'],
    talk: [
      { ask: 'What are you learning today?', keys: /learn|lesson|today|practi/, say: ['Kiting. You bring the wing up over your head and keep it there without going anywhere. It’s like flying a kite that wants to walk you to Arizona.', 'Launching backwards. You face the wing, pull it up, then turn round and go. My feet haven’t agreed to it yet.'] },
      { ask: 'Have you been off the cliff yet?', keys: /cliff|yet|solo|flown|fly/, say: ['Once, on a tandem. I screamed for four seconds and then I didn’t say a word for fifteen minutes. That’s when I signed up.', 'Not alone. You start on small hills inland. Torrey comes later, when landing on a lawn is boring.'] },
      { ask: 'Is it hard to learn?', keys: /hard|difficult|easy|long/, say: ['The arms are easy. Learning to stop when something feels wrong is the hard bit. They let you say no here, and nobody rolls their eyes.', 'A week or two of days for the first rating. Then you find out how little you know.'] },
      { ask: 'What made you start?', keys: /why|made you|reason/, say: ['I used to eat lunch on that bench and watch them. One day I got tired of being the person on the bench.', 'My sister bought me a tandem for my birthday. She’s very sorry now.'] },
      { ask: 'What’s your instructor like?', keys: /instructor|teacher|coach/, say: ['Patient. Says “again” in the same voice every single time.', 'Never raises their voice, which is somehow worse when you’ve walked your wing into a chair.'] },
    ],
    other: ['I don’t know that one. I know “hands up” and “keep running”.', 'Ask the one who looks relaxed. That’s the instructor.'],
  },
  instructor: {
    label: 'Flight instructor',
    from: ['tandem pilot', 'teaching here for years', 'Gliderport staff'],
    personality: 'Easygoing instructor and tandem pilot who has seen everything. Clear, brief, safety first, jokes second.',
    greet: ['Hello there. If you’re watching, watch from behind the red logs. If you’re flying, see the shop first.', 'One eye on you, one eye on the lawn. What can I do for you?', 'You’re not my two o’clock, are you?'],
    talk: [
      { ask: 'What’s a tandem flight like?', keys: /tandem|passenger|ride|book|try/, say: ['You’re strapped in front of me, we take a few steps, and the ground leaves. Then we cruise the cliffs a little above the edge. You can sign up in the shop.', 'Mostly it’s sitting down with a very good view. The only job you have is to keep walking until I say stop.'] },
      { ask: 'Who shouldn’t fly?', keys: /shouldn|limit|how old|weight/, say: ['Anyone being talked into it by their friends. If you want to, we’ll find a way. If you don’t, the cafe does a good sandwich.', 'There are weight and wind limits and the shop will go through them. Mostly I look at people’s faces.'] },
      { ask: 'Do you ever call it off?', keys: /call it|cancel|wind|condition|weather/, say: ['All the time. Too strong, too light, crossed, fog. This coast has a marine layer that doesn’t read our booking sheet.', 'If I can’t see the pier, I don’t launch. It’ll still be a cliff tomorrow.'], dark: NO_FLYING },
      { ask: 'What do beginners get wrong?', keys: /beginner|wrong|mistake|student|learn/, say: ['They sit down too early. You have to keep running after your brain says you’re flying.', 'They look at their feet. You go where you look, so look at the horizon.'] },
      { ask: 'Who decides who goes first?', keys: /first|traffic|rule|right of way|decide/, say: ['There are ridge rules. Whoever has the cliff on their right has the right of way, so the other one gives way. Then everyone turns away from the hill.', 'The flight director runs the lawn. In the air it’s good manners and very good eyesight.'] },
      { ask: 'Best day you’ve had here?', keys: /best|favou?rite|remember/, say: ['A January evening, smooth as glass, whales below and the green flash at the end. I had a passenger who was ninety. She told me to go round again.', 'Any day a student lands, stands there, and forgets to let go of the brakes because they’re grinning.'] },
    ],
    other: ['Good question for the shop. I only do up and down.', 'Hold that thought, somebody’s wing is moving. No, it’s fine. Go on.'],
  },
  cafe: {
    label: 'At the cafe',
    from: ['here most Sundays', 'visiting from Tucson', 'a biotech tech on lunch', 'a dog walker from La Jolla', 'in from Escondido for lunch', 'a mail carrier', 'celebrating a birthday', 'a golfer hiding from the back nine'],
    older: ['retired from the Navy', 'here every Thursday since retiring'],
    personality: 'Relaxed regular or visitor having lunch on the gliderport patio, watching the flying.',
    greet: ['Pull up a chair if you can find one. Hold on to your napkin, though.', 'I ordered twenty minutes ago and I honestly forgot. Look at that.', 'You’re blocking a very good view, but you seem nice.', 'That table’s free if you don’t mind the wind trying to eat your lunch.', 'I tell people I come for the sandwich. I don’t come for the sandwich.', 'We’re betting on who lands on the grass and who has to walk.'],
    talk: [
      { ask: 'What’s good here?', keys: /good here|eat|food|order|menu|lunch|sandwich|coffee|hungry/, say: ['Sandwiches, mostly. Get something with a wrapper, since the breeze takes lettuce. Then sit on the deck side.', 'I have the same thing every time, with a coffee. You’re paying for the view, and the view is a bargain.'] },
      { ask: 'Do you come here a lot?', keys: /come here|often|a lot|regular/, say: ['Often enough that the pilots ask me what the wind did in the morning.', 'Whenever someone visits. I say we’re going for lunch, and then I watch their face when they walk round the corner.'] },
      { ask: 'Would you ever fly?', keys: /fly|tandem|would you|tried/, say: ['I did a tandem for my birthday. I kept my eyes shut for the first bit, which my pilot found very funny.', 'Absolutely not. I am a ground person with a ground lunch.'] },
      { ask: 'When’s the best time to come?', keys: /when|best time|busy|weekend/, say: ['After lunch, when the breeze comes up. Mornings are often gray and everyone just stands about looking at the sky.', 'Weekday afternoons. On a sunny Saturday you’ll circle that dirt lot like a gull.'] },
      { ask: 'Where else should I go around here?', keys: /where else|around|visit|recommend|nearby/, say: ['The reserve just north, for the Torrey pines. They hardly grow anywhere else on earth. And the Salk Institute courtyard, if you like concrete and silence.', 'Walk down to the overlook south of the lots. You can see all the way to La Jolla.'] },
    ],
    other: ['No idea, but I’ll think about it over the rest of this coffee.', 'You’d have to ask one of the people in helmets.', 'Sorry, one just went right over the roof. What were you saying?'],
  },
  spectator: {
    label: 'Watching the gliders',
    from: ['visiting from Minnesota', 'a photographer', 'a teacher from Chula Vista', 'on a road trip', 'here on a day off', 'visiting a friend in Hillcrest'],
    older: ['a grandparent of three', 'here with the whole family'],
    personality: 'Someone who came to watch the flying and has lost track of time. Curious, chatty, not a pilot.',
    greet: ['Watch the orange one. It hasn’t flapped once. I know they don’t flap. Still.', 'We stopped for five minutes. That was an hour ago.', 'Shh. Listen. You can hear the lines whistle when they come over.', 'I keep holding my breath every time one goes off the edge.', 'My neck hurts and I’m not leaving.', 'I’ve taken two hundred pictures and every one is a dot.', 'Somebody just waved at me from up there. I waved back with my sandwich.', 'It’s better than television and it’s free.', 'I counted eleven of them at once a minute ago.'],
    talk: [
      { ask: 'How do they stay up without an engine?', keys: /engine|stay up|how do they|work/, say: ['Somebody explained it to me. The wind comes off the sea, hits the cliff and goes up. They sit in the part that’s going up. It sounds made up, but there they are.', 'Same as the pelicans, I think. Find the cliff, lean on the air.'] },
      { ask: 'Seen anything good today?', keys: /seen|good today|today|exciting/, say: ['One came in to land, changed their mind a foot off the grass and went back out. The whole patio clapped.', 'A hawk was flying with them. Properly with them, turning when they turned.'] },
      { ask: 'Where’s the best place to watch?', keys: /where|best place|watch|spot|photo/, say: ['By the red logs, with the sun behind you. Past them it’s pilots only, and they do tell you.', 'The overlook south of the lots, for the coast. Here, for the takeoffs. Stay on the inside of the posts, because that sandstone breaks off.'] },
      { ask: 'Would you try it?', keys: /\btry|would you|tandem|fly/, say: ['Ask me again after one more. I’ve been saying that since noon.', 'I’ve got the form in my pocket. I’ve had it there for two visits.'] },
      { ask: 'Did you come far?', keys: /far|from|visit/, say: ['Far enough that this counts as warm. People here are wearing jackets.', 'Up the 5, off at Genesee, follow the road past the Salk until it turns to dirt. I thought I’d gone wrong.'] },
    ],
    other: ['I couldn’t say. I’m only here for the looking up.', 'Sorry, I missed that. Red one just turned right over us.'],
  },
  hiker: {
    label: 'Hiker',
    from: ['Normal Heights', 'a geologist on a day off', 'in town for a conference', 'Mira Mesa', 'walks here every week', 'training for Whitney', 'a birder from Oceanside'],
    personality: 'Walker on the bluff trails between the gliderport lots and Black’s Beach. Practical, observant, likes rocks, birds and good shoes.',
    greet: ['If you’re going down, you’re wearing the right face and the wrong shoes.', 'Just getting my breath. Down took ten minutes. Up took the rest of my life.', 'Stay inside the posts, would you? I saw a piece the size of a car go last winter.', 'Lovely, isn’t it? That’s Scripps Pier, the thin line past the point.', 'I come for the quiet. Then a paraglider says hello from forty feet up.', 'The trail starts by the signs, south of the lots. It’s steeper than it looks, and it looks steep.'],
    talk: [
      { ask: 'How’s the trail down to the beach?', keys: /trail|get down|beach|steep|path/, say: ['Steep, with old timber steps and a handrail in the worst parts, and loose sand on top of it all. It drops about three hundred feet. Go slowly and keep your hands free.', 'Fine when it’s dry. After rain the clay turns to soap, and then I go round by the paved road from La Jolla Farms.'] },
      { ask: 'Are the cliffs safe?', keys: /safe|cliff|danger|unstable|fence|edge|fall/, say: ['Not the edges. It’s soft sandstone and it breaks without warning, top and bottom. Stay inside the posts up here, and don’t sit right under the face on the beach.', 'They’re falling down, slowly, all the time. That’s what makes them beautiful, and it’s why the posts are where they are.'] },
      { ask: 'What kind of rock is this?', keys: /rock|stone|geolog|layer|fossil|sand/, say: ['The pale stuff on top is Torrey Sandstone, an old sand bar. The greenish layers below are the Delmar Formation, lagoon mud with oyster shells in it. Nearly fifty million years old.', 'Look for the slanted stripes. That’s sand being pushed along by a tide nobody ever saw.'] },
      { ask: 'Seen any wildlife?', keys: /wildlife|animal|bird|snake|whale|dolphin|seen/, say: ['Ravens, a kestrel, lizards every two steps. Peregrines nest along these cliffs. And yes, there are rattlesnakes, so look where you put your hands.', 'Dolphins, just past the surf, twice this week. In winter you can pick out gray whales from the overlook if you’re patient.'] },
      { ask: 'Is there another way back up?', keys: /another|back up|other way|road|easier|return/, say: ['The paved road at the south end, up to La Jolla Farms. It’s longer, but it’s a road. Cars aren’t allowed, so it’s just you and the wetsuits.', 'Along the sand to Scripps, if the tide is low. If it’s coming in, don’t. The water reaches the rocks at the point and there’s no way out.'] },
      { ask: 'What’s growing up here?', keys: /grow|plant|flower|tree|pine\b|scrub/, say: ['Sagebrush, lemonade berry, buckwheat. Rub a leaf of the sage and smell your fingers. The ice plant is pretty and it doesn’t belong here.', 'The famous pines are mostly north, in the reserve. The Torrey pine is about the rarest pine in the country.'] },
    ],
    other: ['I don’t know, but it’d be a good thing to wonder about on the way up.', 'You’d want a local for that. I just know the footpaths.', 'Hm. Ask me at the top, I’ll have more air.'],
  },
  sunbather: {
    label: 'On the beach',
    from: ['off work until Monday', 'Bankers Hill', 'a line cook on a day off', 'reading a bad novel', 'here with friends', 'a night-shift nurse', 'here every Friday', 'Kensington', 'Imperial Beach'],
    personality: 'Someone lying on a towel on Black’s Beach with nowhere to be. Unhurried, friendly, a little drowsy.',
    greet: ['Mm? Oh, hi. Is it still the same day?', 'You’re in my sun. No, no, you’re fine. It’s a big sun.', 'I carried this towel down three hundred feet of cliff and I’m going to get my money’s worth.', 'If you’re selling something, I didn’t bring a pocket.', 'Best beach in San Diego, because the walk keeps the crowd away.', 'Put your bag up there, the tide’s sneaky.', 'I’m on page nine. I’ve been on page nine since eleven.', 'No clocks and no meetings down here. Imagine.'],
    talk: [
      { ask: 'How’s the water?', keys: /water|swim|cold|warm|temperature/, say: ['Cold until your knees, then you stop noticing, then you notice again. Swim near a lifeguard if you go in. It pulls hard here.', 'Refreshing, which is what people say when they’ve come straight back out.'] },
      { ask: 'Is it always this quiet?', keys: /quiet|busy|crowd|always|people/, say: ['On weekdays, yes. There’s no lot, no snack bar and no shortcut. Everybody here wanted to be here.', 'Hot weekends fill up near the trail. Walk ten minutes and you’ve got it to yourself again.'] },
      { ask: 'Isn’t this a nude beach?', keys: /nude|naked|clothes|clothing|optional/, say: ['The north part, by custom, has been since the seventies. People keep to themselves and so should you. No photos, that’s the one real rule.', 'Up that way, yes. Nobody minds what you wear. They mind if you stare.'] },
      { ask: 'Anything I should have brought?', keys: /brought|bring|need|sunscreen/, say: ['Water. More than that. And carry your trash up, because nobody else is going to carry it for you.', 'A hat, water, and shoes for the climb. I watched somebody try it in flip-flops. It was a long afternoon.'] },
      { ask: 'How long are you staying?', keys: /how long|staying|leave|going home|plan/, say: ['Until the shadow of the cliff… no, it faces west. Until sunset, then.', 'Until I’m brave enough for that hill. So, a while.'], dark: ['I meant to leave at sunset. Then the stars came out. I’ve got a flashlight for the trail, and so should you.'] },
      { ask: 'Do gliders ever land down here?', keys: /glider|land|pilot|sky/, say: ['Now and then one drops in, folds everything up and trudges off to the trail looking thoughtful.', 'They come along the cliff so low you can see their shoes. You wave, they wave. It’s nice.'] },
    ],
    other: ['That sounds like a tomorrow question.', 'Couldn’t tell you. I left my brain in the car, and the car is up there.', 'Mm. Let me think about it with my eyes closed.'],
  },
  tide_walker: {
    label: 'Walking the tide line',
    from: ['La Jolla Shores', 'out every day', 'a shell collector', 'University City', 'Del Mar'],
    older: ['a retired oceanographer'],
    personality: 'Someone walking the wet sand at Black’s Beach. Knows tides, shells and birds, and likes company for a minute.',
    greet: ['Walk on the wet part. It’s like pavement, only better.', 'I do this every day. It’s never the same beach twice.', 'Watch the next one, it’ll reach your shoes.', 'I found half a sand dollar. I always find half.', 'We go to the rocks and back. That’s the rule, and then coffee.', 'Hello! I’ll stop, but not for long. The tide doesn’t.'],
    talk: [
      { ask: 'Is the tide coming in?', keys: /tide|coming in|going out|low|high/, say: ['Look at the sand. If it’s dark and shiny well above the waves, the water’s leaving. If the foam runs over dry sand, it’s coming in.', 'Check a table before you go far. At high tide the water comes right up to the rocks toward Scripps, and people get stuck there every year.'] },
      { ask: 'Find anything interesting?', keys: /find|found|shell|interesting|collect/, say: ['Bean clams, a crab claw, one very good stone. After a big swell there’s kelp everywhere with a whole city living in the roots.', 'Sea glass, now and then. I leave the live ones and take a photo.'] },
      { ask: 'How far does the beach go?', keys: /how far|north|south|del mar/, say: ['North, you can walk under the reserve and on toward Del Mar at low tide. South, you get to the rocks and then Scripps Pier.', 'Further than your legs. It’s a good three miles up to the state beach, and it feels like six in soft sand.'] },
      { ask: 'What are those little birds?', keys: /bird|sandpiper|gull|pelican/, say: ['Sanderlings. They run down after each wave and run back up from the next one. They’ve never once been caught.', 'The long line just over the waves is brown pelicans. They’re riding the air the swell pushes up, same trick as the gliders.'] },
      { ask: 'Anything in the water to worry about?', keys: /worry|sting|shark|jelly|\brip|danger|water/, say: ['Stingrays, in summer. Shuffle your feet and they’ll move. And rip currents, all year. If one takes you, swim along the beach, not at it.', 'The leopard sharks down by the Shores are harmless. The waves here aren’t.'] },
      { ask: 'Do you ever see it glow at night?', keys: /glow|night|biolum|red tide|blue/, say: ['When there’s a red tide, yes. The water looks like rust by day, and at night every wave breaks blue. I cried the first time, I don’t mind saying.', 'Not every year. When it happens, word gets round and the whole city is standing here in the dark, whispering.'] },
    ],
    other: ['I’ll think about that as far as the rocks.', 'I don’t know. The older I get the more I say that, and it’s a relief.', 'Ask me about sand. I’m good on sand.'],
  },
  surfer: {
    label: 'Surfer',
    from: ['Clairemont', 'a plumber from La Mesa', 'surfing here since high school', 'Cardiff', 'a carpenter', 'Bay Park'],
    personality: 'Experienced Black’s surfer in a wetsuit on the sand, reading the sets. Laconic, respectful of the wave, not showy.',
    greet: ['Just watching a set or two first. Always watch first.', 'Two more waves, I said. That was at eight.', 'It’s bigger than it looks from up on the cliff.', 'Hey. Mind the fins.', 'Wind’s still off the land. Give it an hour and it’ll be all bumps.'],
    talk: [
      { ask: 'How’s the surf today?', keys: /today|wave|how.s the surf|sets?\b/, say: ['Peaky. Lefts and rights, and a hard shoulder if you pick the right one. The close-outs will fold you in half.', 'Sets come every ten minutes or so. Everyone sits up straight, and then everyone paddles at once.'], dark: ['Too dark now. I rode the last one in on faith.'] },
      { ask: 'Why are the waves so good here?', keys: /why|canyon|good here|shape|power/, say: ['There’s a deep canyon under the water just south. It bends the swell and stacks it up into peaks right here. Walk half a mile and it’s ordinary.', 'Deep water close in. The swell doesn’t slow down much before it hits the bar, so it arrives with everything it had.'] },
      { ask: 'Could a beginner surf here?', keys: /beginner|learn|teach|easy|could i/, say: ['Not here. It breaks boards, and people. Go to La Jolla Shores, a couple of miles south. It’s soft and there’s a school on every corner.', 'I’d say no, and I’d be being nice. Learn at the Shores. This will wait for you.'] },
      { ask: 'Do locals mind visitors?', keys: /local|visitor|mind|etiquette|rule|crowd/, say: ['Don’t drop in, don’t snake, hold on to your board. Do that and you’re fine. Hoot for somebody else’s wave and you’re more than fine.', 'It gets crowded on a good swell. Wait your turn. The wave you want is usually the one after.'] },
      { ask: 'When does it get really good?', keys: /when|best|season|winter|good time/, say: ['Winter. A long swell from the northwest with an east wind in the morning. I’ve called in sick for less. So has my boss, who was next to me.', 'Early. The land breeze holds the faces up until mid morning, then the sea breeze comes in and it’s the gliders’ turn.'] },
      { ask: 'You carry that board up the cliff?', keys: /carry|board|cliff|trail|hill/, say: ['Every time. It weighs nothing going down and forty pounds coming up.', 'I use the paved road from the Farms. The trail and a long board don’t get along in the wind.'] },
    ],
    other: ['Couldn’t tell you. I’ve got water in both ears.', 'Hang on, set. No. False alarm. What?', 'Not my department. I do waves.'],
  },
  student: {
    label: 'UCSD student',
    from: ['second-year, biology', 'third-year, computer science', 'fourth-year, visual arts', 'first-year, undeclared', 'third-year, oceanography', 'grad student, physics', 'second-year, economics', 'fourth-year, structural engineering', 'transfer, psychology'],
    personality: 'UC San Diego student with a free afternoon by the ocean. Warm, a bit tired, funny about coursework, glad to be off campus.',
    greet: ['Hey! Are you from campus too? Everyone’s hiding from something down here.', 'My lecture is recorded. That’s what I’m telling myself.', 'We said we’d study out here. Nobody has opened a laptop.', 'I lived ten minutes from this for a year before I found out it existed.', 'Hi! Please don’t tell my lab partner you saw me.', 'I’ve got section at five, so this is a very short vacation.', 'If it’s about the midterm, I don’t want to know.', 'Friday tradition. We walk over, look at the ocean and complain about parking.'],
    talk: [
      { ask: 'Skipping class?', keys: /skip|class|lecture|section|campus|ucsd|college|student/, say: ['Skipping is a strong word. I moved it. The podcast goes up tonight and I’ll watch it at double speed.', 'No, I planned this. Nothing on Fridays, and it only cost me three classes in a row on Tuesday.'], dark: ['It’s night, I’m free. The problem set disagrees, but it can wait an hour.'] },
      { ask: 'How do you get here from campus?', keys: /get here|walk|bus|from campus|far/, say: ['Walk west past the Salk Institute until the road turns to dirt. Twenty-five minutes from Geisel, less if you’re late.', 'On foot. Parking here is free, but then you’d have to own a car, and then you’d have to park it at school.'] },
      { ask: 'Come here a lot?', keys: /often|a lot|come here|always/, say: ['Every week in fall. Around finals I either come daily or not at all.', 'Whenever the whole floor needs air. Somebody knocks on doors and we go.'] },
      { ask: 'Which college are you in?', keys: /which college|muir|revelle|marshall|warren|roosevelt|sixth|seventh|eighth|dorm|live/, say: ['Muir. We tell everyone it’s the beach college. It’s mostly trees and stairs.', 'Seventh. From the top floor you can see this water, which is bad for my grades.', 'Marshall, but I live off campus now, so really I’m in the college of the 201 bus.'] },
      { ask: 'Best place to study?', keys: /study|library|geisel|exam|midterm|final|homework/, say: ['Geisel, sixth floor, facing west. You can see the ocean and feel sorry for yourself.', 'Not here. Sand gets into the keyboard and the wind turns your pages for you.'] },
      { ask: 'Would you go up in one of those?', keys: /glider|fly|tandem|sky|go up/, say: ['We’re saving for a tandem. At the current rate we’ll fly at graduation.', 'My roommate did. She said it was the quietest half hour of the whole quarter.'] },
    ],
    other: ['That wasn’t on the study guide.', 'No idea, but I could cite something.', 'Ask me after finals. I’ll know things then, briefly.'],
  },
};

/** What anyone out here can answer if it is typed. `plain` topics are clear enough to come before a person's own. */
const SHARED: readonly { keys: RegExp; say: readonly string[]; plain?: true }[] = [
  { plain: true, keys: /toilet|bathroom|restroom/, say: ['There are portable toilets up by the gliderport lot. There’s nothing on the sand, so plan ahead.'] },
  { plain: true, keys: /park(ing)?\b|\blot\b/, say: ['The dirt lot at the gliderport is where people park. It fills up on sunny weekends, and the ruts are deeper than they look.'] },
  { plain: true, keys: /salk/, say: ['That’s the concrete building just inland. Louis Kahn designed it. The courtyard has one thin line of water running straight at the ocean.'] },
  { keys: /pier|scripps/, say: ['The pier is down the coast to the south. Scientists use it, so you can’t fish off it, but you can walk under it.'] },
  { plain: true, keys: /campus|ucsd|college|geisel|library|class\b|student|university/, say: ['The campus? Straight inland, across the road. I only see it from this side, and it looks busy.', 'I’m not from the university. I hear the library looks like a spaceship.'] },
  { keys: /whale|dolphin|seal/, say: ['Look past the last line of waves. Dolphins most weeks. Gray whales go by in winter.'] },
  { keys: /beach|get down|trail/, say: ['There’s the steep trail from the gliderport, or the paved road from La Jolla Farms at the south end. Both feel longer on the way up.'] },
  { keys: /sunset|green flash|evening/, say: ['Best seat in the county. Watch the last second of it. If the air’s clear you might see the green flash.'] },
  { keys: /eat|food|hungry|coffee|drink|water/, say: ['The cafe at the gliderport is the only food for a good walk in any direction. Bring your own water.'] },
  { keys: /weather|fog|cloud|gray|grey|sun\b/, say: ['It’s often gray in the morning and clear by lunch. In June it doesn’t bother clearing.'] },
  { plain: true, keys: /your name|who are you/, say: ['{first}. And you’re someone who talks to strangers. Good habit.'] },
  { plain: true, keys: /thank|bye|see you|take care|enjoy|later|cheers/, say: ['You too. Mind how you go on that hill.', 'Any time. Look after yourself.', 'Take care. Watch the edges.'] },
  { plain: true, keys: /^(hi|hey|hello|yo|sup)\b|how are you/, say: ['Hello again. I’m well. It’s hard not to be, out here.', 'Doing fine. Ask me on a Monday.'] },
];

const VOICES: Record<LocalKind, Voice> = { ...COAST, ...CAMPUS_VOICES };

const JETPACK_ASK = 'What do you think of the jetpack?';
const JETPACK: Partial<Record<LocalKind, string>> & { any: string } = {
  instructor: 'I think you need to check in at the shop before you go anywhere near my airspace with that.',
  pilot: 'No wing, no reserve and it’s on fire. I’ll stick with string.',
  hang_pilot: 'That’s cheating. Where’s the skill in up?',
  landed_pilot: 'I would give you my wing, my car and my house to borrow that for one hill.',
  sunbather: 'Please don’t start it near the towels.',
  tide_walker: 'The sanderlings hate it. I’m undecided.',
  student: 'Is that from the engineering school? Tell me it’s somebody’s senior project.',
  surfer: 'Loud. But I’d take a tow out past the break.',
  any: 'I thought I’d seen everything come off this cliff. Apparently not.',
};
const BYE = ['I’ll leave you to it. Enjoy the day.', 'Thanks, that’s good to know.', 'Nice talking to you.'] as const;
const WAY = /^Which way is .+\?$/;

const hash = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};
const isDark = (hour: number): boolean => hour >= 19.2 || hour < 5.8;

export function localPersona(ped: PedestrianState) {
  const { kind, name, serial, older } = ped.local!, voice = VOICES[kind], places = (older && voice.older) || voice.from, from = places[serial % places.length];
  return {
    id: ped.id, name, role: ped.role, roleLabel: voice.label, archetype: 'coast_local' as const, local: kind,
    college: isCampusKind(kind) || kind === 'student' ? 'UC San Diego' : 'Torrey Pines coast', majorOrDept: voice.label, yearOrTitle: from, shortMeta: `${voice.label} · ${from}`,
    personality: voice.personality, greeting: voice.greet[serial % voice.greet.length],
    quickPrompts: localChoices(kind, ped.id, [], 'foot'),
  };
}

/** Three things to say next: questions not yet put, then a way to end the talk. */
export function localChoices(kind: LocalKind, id: string, asked: readonly string[], mode: LocomotionMode, near?: string): [string, string, string] {
  const all = VOICES[kind].talk.map(({ ask }) => ask), start = hash(id) % all.length;
  const open = [...all.slice(start), ...all.slice(0, start)].filter((ask) => !asked.includes(ask)).slice(0, asked.length ? 2 : 3);
  // From the second turn on there is always a friendly way out.
  if (asked.length && open.length < 3) open.push(BYE[(hash(id) + asked.length) % BYE.length]);
  for (const ask of all) if (open.length < 3 && !open.includes(ask)) open.unshift(ask);
  if (mode === 'jetpack' && !asked.includes(JETPACK_ASK)) open[2] = JETPACK_ASK;
  else if (near && !asked.length && hash(id) % 2 === 0) open[2] = `Which way is ${near}?`;
  return [open[0], open[1], open[2]];
}

/** An answer in character. `said` holds what this person has told the player already, so they do not repeat themselves. */
export function localReply(kind: LocalKind, id: string, name: string, message: string, said: readonly string[], hour: number): string {
  const voice = VOICES[kind], text = message.trim(), lower = text.toLowerCase().replace(/’/g, "'");
  const fresh = (lines: readonly string[]): string => {
    const start = hash(id + lines[0]) % lines.length, order = [...lines.slice(start), ...lines.slice(0, start)];
    return order.find((line) => !said.includes(line)) ?? order[said.length % order.length];
  };
  const campus = isCampusKind(kind), common = campus ? CAMPUS_SHARED : SHARED;
  if (WAY.test(text)) return campus ? 'Open your map with [G] and it’ll show you. It’s further than it looks, everything is.' : 'Inland from here, back past the lots. Open your map with [G] and it’ll show you. I’d only send you the pretty way round.';
  if (lower.includes('jetpack')) return JETPACK[kind] ?? (campus ? 'Is that allowed on campus? Never mind. Don’t tell me.' : JETPACK.any);
  if ((BYE as readonly string[]).includes(text)) return fresh(common.find(({ keys }) => keys.test('thanks'))!.say);
  const asked = voice.talk.find(({ ask }) => ask === text), plain = common.find((topic) => topic.plain && topic.keys.test(lower));
  // Students know the campus, so their own answers come first.
  const own = asked ?? (plain && kind !== 'student' ? undefined : voice.talk.find(({ keys }) => keys?.test(lower)));
  if (own) return fresh(own.dark && isDark(hour) ? own.dark : own.say);
  const shared = plain ?? common.find(({ keys }) => keys.test(lower));
  if (shared) return fresh(shared.say).replace('{first}', name.split(' ')[0]);
  return fresh(voice.other);
}

/** Setting and manner for the online model. */
export function localBriefing(kind: LocalKind, near: string): string[] {
  const voice = VOICES[kind];
  if (isCampusKind(kind)) return [
    `Setting: UC San Diego in La Jolla. You are near ${near}. Right now you are: ${voice.label.toLowerCase()}.`,
    `What you might say: ${voice.talk.map(({ say }) => say[0]).join(' ')}`,
    'You are in the middle of this activity, so mention it. Speak in one or two short, natural sentences.',
  ];
  return [
    `Setting: the Torrey Pines Gliderport and Black's Beach below it, in La Jolla, San Diego. You are near ${near}.`,
    `What you might say: ${voice.talk.map(({ say }) => say[0]).join(' ')}`,
    'Places you know: the gliderport shop, cafe and dirt lots, the red logs spectators stay behind, the steep trail to Black\'s Beach, the paved road from La Jolla Farms, Scripps Pier to the south, the Torrey Pines reserve to the north, the Salk Institute inland.',
    kind === 'student'
      ? 'You are an adult student at UC San Diego, off campus for the afternoon. Speak casually, in full sentences.'
      : 'You are not a student and do not talk like one. Speak plainly, as a person enjoying the coast, in full sentences without slang.',
  ];
}
