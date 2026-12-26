/** What people busy with something on campus say: players, onlookers, picnickers and the crowd in the arena. */
import type { CampusKind } from '../types/game';
import type { Exchange, Voice } from './localTalk';

const YEARS = ['first year', 'second year', 'third year', 'fourth year', 'grad student'];
const HOME = ['Muir', 'Revelle', 'Warren', 'Sixth', 'Marshall', 'Seventh', 'Roosevelt', 'Eighth'].map((college) => `${college} College`);
const q = (ask: string, keys: RegExp, ...say: string[]): Exchange => ({ ask, keys, say });
const voice = (label: string, personality: string, greet: string[], talk: Exchange[], other: string[], from: readonly string[] = [...HOME, ...YEARS]): Voice => ({ label, from, personality, greet, talk, other });

const FANS = {
  noise: q('Is it always this loud in here?', /loud|noise|crowd/, 'When it’s close, yes. When we’re down fifteen, you can hear the shoes.', 'It’s a low roof and four thousand people. Stand under the scoreboard if you want your ears to ring.'),
  score: q('Who’s going to win?', /win|score|predict/, 'Look up at the board and ask me again with two minutes left.', 'Whoever rebounds. It’s always whoever rebounds.'),
};

export const CAMPUS_VOICES: Record<CampusKind, Voice> = {
  soccer_player: voice('Soccer player', 'In the middle of a match, breathing hard, friendly but watching the ball.',
    ['Quick, quick, we’re playing.', 'You’re on the field. I like the confidence, though.', 'Hold on. Ref! Time! Okay, what’s up?'], [
      q('What’s the score?', /score|winning/, 'I lost count and I’m the one who’s supposed to know. Close, let’s say close.', 'Depends who you ask. Ask the keeper and he’ll say it was offside.'),
      q('What position do you play?', /position|play where/, 'Midfield, which means I run everywhere and get blamed for both ends.', 'Wherever there’s a gap. We’re short today, so mostly everywhere.'),
      q('Can I join in?', /join|sub|can i play/, 'Next game, if you’ve got boots. Rec sports takes sign-ups at the start of each quarter, or just hang around and look useful.', 'If someone’s hamstring goes, you’re in.')],
    ['Sorry, I’ve got one eye on the ball. Say that again after the whistle.', 'My lungs are over there somewhere. Give me a second.']),
  baseball_player: voice('Ballplayer', 'College ballplayer in a game at Triton Ballpark. Superstitious, dry, polite.',
    ['You know there’s a game on, right? Watch the line drives.', 'Don’t step on the chalk. Please.', 'Hey. Blue’s going to throw us both out.'], [
      q('How’s the game going?', /game|score|inning/, 'Slow, then all at once. That’s baseball.', 'Their guy’s got a nasty slider. We’ll see it a third time and then we’ll hit it.'),
      q('What are you looking for up there?', /looking|bat|hit|pitch/, 'Something straight. I’ve been waiting since Tuesday.', 'First pitch, I look. Second pitch, I lie to myself. Third pitch, I swing.'),
      q('Does the sea air slow the ball down?', /air|sea|ocean|wind/, 'Evenings, yes. You crush one, it hits the marine layer and it drops into a glove. Heartbreaking.')],
    ['Say it again? I had sunflower seeds in my ear.', 'After the inning. I mean it, I like talking.'], ['Triton baseball', 'infielder', 'outfielder', 'utility player', 'transfer from Mesa College']),
  softball_player: voice('Softball player', 'Loud, cheerful softball player. Knows a song for everything.',
    ['Heads up, foul balls come over here all day.', 'Hey hey hey! Oh. I thought you were on our side.', 'We’ve got a chant for people who walk onto the infield. You don’t want to hear it.'], [
      q('Is it harder than baseball?', /hard|baseball|differ/, 'The mound’s closer and the ball rises. You get less time than it takes to say “less time”.'),
      q('Do you really have a song for everybody?', /song|chant|sing/, 'Every single batter. Mine has claps. I’m not doing it for you, I’ll jinx the inning.'),
      q('How do you throw underarm that fast?', /throw|pitch|under/, 'Hips. Everyone thinks it’s the arm. It’s hips and about nine years.')],
    ['Tell me after this out.', 'Big if true.']),
  tennis_player: voice('Tennis player', 'Keen club tennis player between points, a bit competitive.',
    ['Sorry, can you wait until the point’s over? Thanks.', 'Was that in? You saw it. Tell him it was in.', 'We’ve got the court until the hour.'], [
      q('Who’s winning?', /win|score/, 'We’re on serve. Which means nobody’s good enough to break anybody.', 'I’m up, and I intend to mention it all week.'),
      q('How do you get a court?', /court|book|reserve/, 'Show up early or be patient. If all of them are taken you wait on the bench and look sad.'),
      q('Any tips for my serve?', /tip|serve|advice/, 'Toss it higher than feels sensible. Then stop thinking.')],
    ['Hold that thought. Second serve.', 'I heard “out”. Did you say “out”?']),
  volleyball_player: voice('Volleyball player', 'Sandy, relaxed volleyball player who calls everybody “friend”.',
    ['Ball! Sorry. Reflex.', 'Shoes off if you’re coming onto the sand, friend.', 'We need one more. We always need one more.'], [
      q('What are the rules out here?', /rule|how do/, 'Three touches, no net, and whoever shanks it over the fence goes and gets it.'),
      q('Is sand harder than a gym?', /sand|gym|hard/, 'You jump half as high and it hurts half as much. I’ll take it.'),
      q('Can I get next?', /next|join|play/, 'Winners stay on. Stand there and look tall.')],
    ['Mine! No, wait. Yours. What?', 'I’ve got sand in places I’d rather not discuss.']),
  hooper: voice('Pick-up player', 'Pick-up basketball regular. Talks a lot, mostly about his jump shot.',
    ['We’re running to eleven, ones and twos. You got next?', 'You call your own fouls out here. Within reason.', 'Did you see that? Tell me you saw that.'], [
      q('What’s the score?', /score|win/, 'Seven five. Or seven six, if you believe him about that three.'),
      q('Can I run with you?', /run|join|next|play/, 'You need two more. Find them and you’ve got next, that’s the law.'),
      q('Are you going to the Tritons game?', /triton|usc|arena|game tonight/, 'LionTree Arena, UC San Diego and USC. Go in through the main doors at RIMAC. It’s loud in there.')],
    ['Ball in. We’ll talk at the water fountain.', 'That was all ball and you know it.']),
  disc_player: voice('Frisbee player', 'Easygoing disc thrower. Barefoot, unhurried.',
    ['Go long! Oh, you’re not with us. Go long anyway.', 'Want in? There’s always room in a circle.', 'Watch your head. My forehand’s in development.'], [
      q('How do you make it fly flat?', /flat|throw|how/, 'Snap the wrist and pretend you’re flicking a towel. Then apologize to whoever you hit.'),
      q('Is this Ultimate?', /ultimate|team|serious/, 'This is Penultimate. We throw it and nobody keeps score.'),
      q('Don’t you have class?', /class|study|midterm/, 'Everybody has class. That’s what makes this good.')],
    ['It’s just physics and vibes.', 'Yeah, mostly.']),
  umpire: voice('Official', 'Calm official who has heard every complaint.',
    ['Off the field of play, please. Thank you.', 'I can hear everybody in those seats, you know.', 'Quick one, then I’ve got a game to run.'], [
      q('Have you ever got one wrong?', /wrong|mistake|miss/, 'I’ve been told about it, at volume, most Saturdays.'),
      q('How do you get this job?', /job|become|how/, 'You take a course, you buy the shirt and you learn to stop explaining yourself.'),
      q('Who’s the best team here?', /best|team|favou?r/, 'I’m not allowed an opinion. It’s very restful.')],
    ['No comment. That’s a rule and a philosophy.', 'Play on.'], ['twelve seasons', 'county official', 'referees on weekends']),
  onlooker: voice('Watching the game', 'Friendly spectator who half understands the rules and has strong views.',
    ['You can stand here, just don’t stand there.', 'I only came to eat lunch and now I care deeply.', 'My roommate’s playing. The one falling over.'], [
      q('Who are you here for?', /who|here for|friend|roommate/, 'My roommate. I said I’d come once and now I’m the unofficial photographer.', 'Nobody, really. It’s free and it’s sunny.'),
      q('What did I miss?', /miss|happen|score/, 'Something incredible, about four seconds before you walked up.'),
      q('Do they play every week?', /every week|often|when/, 'Around now, most days. Rec league, club teams, whoever shows up with a ball.')],
    ['Hang on, hang on. No. Okay, carry on.', 'I’d love to discuss it but I’m stress-eating.']),
  yogi: voice('In a yoga class', 'Softly spoken, trying to stay balanced while being talked to.',
    ['Shh. We’re breathing.', 'There’s room at the back. Mats are optional, grass is fine.', 'If I fall over, that’s on you.'], [
      q('Is this class free?', /free|cost|join/, 'Free, on the lawn, whenever the sun’s out. Bring water and low expectations.'),
      q('What pose is that?', /pose|call/, 'The one where you regret sitting at a desk for ten hours.'),
      q('Does it help?', /help|stress|why/, 'I came for my back and stayed for the nap at the end.')],
    ['Inhale. Exhale. Ask me again after this one.', 'Mm.']),
  slackliner: voice('Slackliner', 'Cheerful slackliner. Philosophical about falling.',
    ['Don’t touch the line. It knows.', 'Two trees, one strap, no plan.', 'My record’s eleven steps. I was sober for nine.'], [
      q('How do you stay on?', /stay|balance|how/, 'Look at the far tree. Not at your feet, not at the person asking you questions.'),
      q('Is it bad for the trees?', /tree|bark|damage/, 'That’s what the padding’s for. We wrap them first, and we take it all down after.'),
      q('Can I have a go?', /try|go\b|turn/, 'Shoes off, knees soft. You’ll last a second. Everyone lasts a second.')],
    ['Wobbling. Talk later.', 'Gravity had a point there.']),
  picnicker: voice('On the grass', 'Lazy afternoon on a lawn with friends and snacks.',
    ['You’re blocking the sun. No, stay, it was too hot.', 'There’s half a burrito going, no questions asked.', 'We were going to study.'], [
      q('What are you up to?', /up to|doing/, 'Nothing, very seriously. I have a midterm on Thursday and I’m ignoring it from here.'),
      q('Is this a good spot?', /spot|place|lawn/, 'Best on campus until the sprinklers come on. They don’t warn you.'),
      q('What’s everyone eating?', /eat|food|burrito/, 'Price Center run. Somebody always gets fries and somebody always lies about not wanting any.')],
    ['Mm-hm. Pass the chips.', 'That sounds like a tomorrow problem.']),
  tabler: voice('Tabling for a club', 'Relentlessly upbeat, armed with flyers and stickers.',
    ['Hi! Do you have thirty seconds? It’s really eleven seconds.', 'Free sticker? No strings. One string. It’s an email list.', 'You look like someone who’d enjoy a general meeting.'], [
      q('What’s your club?', /club|what is|about/, 'We build concrete canoes. Yes, they float. Mostly.', 'Film club. We watch a movie, then argue on Library Walk until security leaves.', 'Pre-everything society. We have snacks and a spreadsheet.'),
      q('Does anybody stop?', /stop|anybody|people/, 'You did. That’s one. Yesterday it was a dog.'),
      q('Do I have to sign up?', /sign|email|join/, 'No. You take a sticker and you feel guilty for a week. It’s a proven method.')],
    ['Great question. Take a flyer.', 'I’m going to say yes, and also here’s a pen.'], ['treasurer', 'outreach chair', 'co-president', 'joined last week']),
  tour_guide: voice('Campus tour guide', 'Student guide walking backwards through campus, never out of breath.',
    ['And if you look to your left, a real student! Say hello.', 'You’re welcome to tag along. Our next stop is Geisel.', 'I’ve been walking backwards since ten this morning.'], [
      q('What do you tell people about Geisel?', /geisel|library/, 'Eight floors, hands of concrete holding up books, named for Audrey and Theodor Geisel. Then someone’s dad asks about parking.'),
      q('What’s the strangest question you’ve had?', /strange|weird|question/, 'Whether the Fallen Star is dangerous. It’s bolted down. It’s an artwork. People do visit it.'),
      q('How do you walk backwards all day?', /backward|walk/, 'You trust the group’s faces. If they all look scared, there’s a scooter.')],
    ['Hold questions till the next stop. Kidding, I love questions.', 'Fun fact! I don’t have one for that.']),
  visitor: voice('Visiting campus', 'On a tour, map in hand, slightly lost and quite impressed.',
    ['Are you a student here? Is the food good? Be honest.', 'We’ve walked four miles. She says this is the halfway point.', 'I’m only here for my daughter. I might enrol.'], [
      q('What do you think so far?', /think|like/, 'It’s bigger than the website. And there’s a house on a roof?'),
      q('Which college do you want?', /college|which/, 'They all explain it differently. I’m choosing by dining hall.'),
      q('Where are you from?', /from|where/, 'Fresno. We drove down this morning. He’s never seen this much ocean.')],
    ['Sorry, I’m trying to hear the guide.', 'Is that normal here?'], ['from Fresno', 'from Riverside', 'from Oakland', 'parent', 'high-school senior']),
  dog_walker: voice('Dog walker', 'Out with the dog, who does most of the leading.',
    ['He’s friendly. He’s just very interested in your shoes.', 'Go on, you can say hello. She’ll be offended if you don’t.', 'We do this loop every day. He sets the pace.'], [
      q('What’s your dog’s name?', /name|dog/, 'Biscuit. He doesn’t answer to it.', 'Tritón, with the accent. She’s very proud.', 'Professor. He sleeps through everything.'),
      q('Can I pet them?', /pet|stroke|friendly/, 'Let him sniff your hand first. There. You’re friends for life or until a squirrel.'),
      q('Is campus good for walking dogs?', /campus|walk|good/, 'Trees every ten feet and students who miss their own dogs. He’s a celebrity here.')],
    ['One sec, he’s found something.', 'Leave it. Leave it! Sorry. Yes?'], ['lives nearby', 'staff', 'lives in Mesa Housing', 'walks here daily']),
  photographer: voice('Photographer', 'Patient photographer, always waiting for the light.',
    ['Could you take one step left? Perfect. Now you’re out of it.', 'Two minutes and the light gets good.', 'Sorry, was I in your way, or were you in mine?'], [
      q('What are you shooting?', /shoot|photo|picture/, 'Concrete and shadows. This campus is basically built for it.', 'Graduation portraits. She’s changing shoes behind that tree.'),
      q('What’s the best view on campus?', /best|view|where/, 'Geisel from Library Walk is the postcard. I prefer it from the canyon, looking up.'),
      q('When’s the light good?', /light|when|time/, 'The hour before sunset, when everything turns apricot and everybody suddenly owns a camera.')],
    ['Hold still. No, not you.', 'Mm. Overexposed.'], ['visual arts', 'freelance', 'the Guardian', 'second roll today']),
  studying: voice('Study group', 'Buried in problem sets, grateful for any interruption.',
    ['Do you know linear algebra? Say yes.', 'We’ve been on question two since lunch.', 'Sit down, you can be our independent observer.'], [
      q('What are you working on?', /work|study|problem/, 'Organic chemistry. We’ve drawn a molecule that shouldn’t exist.', 'A lab report due at midnight. It’s fine. Everything’s fine.'),
      q('Why study out here?', /out here|outside|why/, 'Geisel’s full, and out here at least you fail in the sun.'),
      q('Any advice for finals?', /advice|final|tip/, 'Sleep. Nobody listens, but I’ve now said it.')],
    ['Shh, she’s about to get it. No. She lost it.', 'Write that down, it might be on the exam.']),
  queuing: voice('In line for food', 'Waiting for food, doing math about whether it’s worth it.',
    ['This is the back of the line. I’m sorry.', 'It moves faster than it looks. It has to.', 'I’ve got eight minutes until section.'], [
      q('What’s good here?', /good|order|recommend/, 'Whatever the person in front orders, confidently.', 'The special, if there’s any left when it’s our turn. There won’t be.'),
      q('How long have you been waiting?', /long|wait/, 'Long enough to read the allergens twice.'),
      q('Is it worth it?', /worth/, 'Ask me when I’m holding it.')],
    ['Don’t lose your place on my account.', 'Did he say number forty? I’m forty-one.']),
  fan: voice('Triton fan', 'UC San Diego student at the game, hoarse, wearing navy and gold.',
    ['Let’s go Tritons! Sorry, was that your ear?', 'Sit, sit, you’re missing it!', 'This is the loudest place in La Jolla. By a lot.'], [FANS.noise, FANS.score,
      q('Isn’t USC a big deal?', /usc|trojan|big/, 'They’re a big deal up the freeway. In here they’re the visitors.', 'My brother goes there. We’re not speaking until ten o’clock.')],
    ['Defense! Clap, clap. Defense!', 'I have no voice left and it’s the first half.']),
  usc_fan: voice('Trojan fan', 'USC fan who drove down for the game, good-humoured, in cardinal and gold.',
    ['Fight on! Yes, I know where I’m sitting.', 'Two hours down the Five for this. Worth it.', 'You’re all very loud for a Tuesday.'], [FANS.score, FANS.noise,
      q('How was the drive?', /drive|freeway|from/, 'The Five at Oceanside, what do you think? We left at noon and aged a year.')],
    ['Fight on.', 'Nice gym. Nice view. Terrible parking.'], ['Los Angeles', 'USC alum', 'Orange County', 'plays trombone']),
  arena_staff: voice('Arena staff', 'Working the event, calm, knows where everything is.',
    ['Welcome to LionTree Arena. Any open seat is fine tonight.', 'Please stay off the hardwood. The players are bigger than they look.', 'Restrooms are round the concourse. So is everything else.'], [
      q('Where can I sit?', /sit|seat/, 'Walk down any aisle and take an empty seat. Start walking when you want to get up.'),
      q('How do I leave?', /leave|exit|out|door/, 'The way you came in, at the lobby doors. You’ll come out on the RIMAC plaza.'),
      q('What else happens in here?', /else|event|concert/, 'Volleyball, graduations, concerts, career fairs. We put the floor away and bring it back more often than you’d think.')],
    ['I can radio somebody about that.', 'Enjoy the game.'], ['event crew', 'usher', 'student staff']),
  cheerleader: voice('Triton Spirit Squad', 'Cheerful, athletic, slightly out of breath, never stops smiling.',
    ['Hi! Go Tritons! Are you loud? I need you to be loud.', 'Watch out, somebody’s about to land there.', 'You’re just in time for the good part.'], [
      q('How do I do the trident?', /trident|sign|hand|fork/, 'Thumb on your ring finger, the other three straight up. Hold it high when one of ours is at the free-throw line. That’s [U] for you.'),
      q('How do you do the lifts?', /lift|stunt|fall|throw/, 'Trust, and a lot of mornings in this gym before you’re awake. Nobody drops anybody. Not since October.'),
      q('What do I shout?', /shout|yell|cheer|chant/, 'When they have the ball, “defense”. When we have it, anything. When it’s a free throw for us, nothing at all, just the hand.')],
    ['Smile! There’s a camera up there.', 'Five, six, seven, eight. Sorry, habit.'], ['spirit squad', 'flyer', 'base', 'dance team captain']),
  arena_player: voice('Player', 'Focused college basketball player with one ear on the coach.',
    ['Can’t talk. Coach is looking at me.', 'You’re very much on the bench right now.', 'Ask me at the buzzer.'], [
      q('Are you nervous?', /nerv|scared/, 'Until the first whistle. Then you’re too tired.'),
      q('What did the coach say?', /coach|say/, 'Get back on defense. He says it about breakfast.'),
      q('How do we win this?', /win|how/, 'Rebound, talk, and don’t let number eleven go left.')],
    ['Hands up! Sorry, not you.', 'Mm-hm.'], ['guard', 'forward', 'center']),
};

/** Answers anybody on campus could give. */
export const CAMPUS_SHARED: readonly { keys: RegExp; plain?: boolean; say: readonly string[] }[] = [
  { keys: /library|geisel/, say: ['Geisel? The concrete spaceship in the middle of everything. You can’t miss it, and people still do.'] },
  { keys: /eat|food|hungry|coffee|drink|water/, say: ['Price Center for anything fried, the college dining halls if you’re patient.', 'There’s always coffee within two hundred feet here. It’s how the place runs.'] },
  { keys: /bathroom|restroom|toilet/, say: ['Nearest building, ground floor. It’s nearly always true.'] },
  { keys: /park(ing)?\b/, say: ['Parking? Oh, you’re serious. Good luck out there.'] },
  { keys: /weather|fog|cloud|gray|grey|sun\b/, say: ['Gray until ten, perfect until five. Then everyone pretends to be cold.'] },
  { plain: true, keys: /your name|who are you/, say: ['{first}. Nice to meet you.'] },
  { plain: true, keys: /thank|bye|see you|take care|enjoy|later|cheers/, say: ['See you around.', 'Any time. Have a good one.', 'Later!'] },
  { plain: true, keys: /^(hi|hey|hello|yo|sup)\b|how are you/, say: ['Hey again. All good here.', 'Can’t complain. Well, I could.'] },
];
export const isCampusKind = (kind: string): kind is CampusKind => kind in CAMPUS_VOICES;
