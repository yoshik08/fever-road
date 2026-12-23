import { ACTION_NAMES, spoken, type Bindings } from './core/bindings';
import type { StepId } from './sim/lesson';

/**
 * What the dream is about.
 *
 * Robin drove all night, already ill, to the sister he had not spoken to for a year, and collapsed on her doorstep. That
 * was five nights ago. He has been driving in her spare bed ever since. Wren sits beside it and tells him everything she
 * remembers, and the fever turns each story into a world with one lit window in it: the plain version.
 *
 * Something else is in there with him. The Lull holds him by five strings, hands, ears, voice, eyes, and one more, and
 * whenever he comes close to waking it pulls, and the world is another world. Each night he beats one of its guards and
 * cuts a string. After the fifth there is only the road home.
 */

/** The plain truth behind each dream, in her words. */
export const MEMORY: Record<string, string> = {
  jelly: 'The summer the bay filled up with jellyfish. You would not go in, so I carried you over the shallows on my back and charged you a biscuit.',
  iris: 'You were six, at the optician, and you thought the big eye on the wall could see everything you had ever done. You confessed to the lamp.',
  canyon: 'The car park with the spiral ramp. We made Dad go round all nine floors, twice, until you were sick in my hat.',
  piano: 'Mrs Abara taught you the left hand and me the right. We were one whole pianist.',
  cereal: 'You hid your duck in the cereal so that nobody else would finish it. Mum poured him out on a Tuesday. He did not apologise.',
  drowned: 'The river came up to the third stair. We slept in the attic, and you waved at the boats on Canal Street as if we had ordered them.',
  wax: 'Two days without power, and we burned every birthday candle in the house. The ones shaped like numbers, too. We were eleven, and four, and seventy.',
  origami: 'You folded every letter from school into a plane and flew it out of my window. That is why nobody ever came to parents\' evening.',
  clocks: 'Grandad\'s watch stopped at ten to two and he went on wearing it. He said it saved time.',
  storm: 'We lay on the bonnet with our heads hanging off the end and watched the rain fall up.',
  market: 'I lost you in the supermarket for eleven minutes. You were in the trolley park. You were driving.',
  parlour: 'We rubbed our socks on the good carpet and then shook hands with the vicar.',
  office: 'Mum\'s office, in the holidays. You stamped APPROVED on my arm, on the wall and on a man called Peter.',
  molar: 'Your first filling. You bit the dentist. I have never been so proud of anybody.',
  pulse: 'They X-rayed you and found the marble, the button and the key to the shed. Dad said well, at least that is the shed solved.',
  knit: 'Nan started that scarf the week you were born and never once cast off. It was four metres long by the end. It is on your bed now.',
  pinball: 'The arcade on the pier. You tilted it and all the lights went out, and the man gave us another go because of your face.',
  library: 'You owe the library nine pounds for a book about roads. You told them you were not finished with it. It is here, on the chair.',
  fungus: 'The wood behind the school. You said every mushroom was a door, and you knocked on all of them, and you waited.',
  suburb: 'We swapped our house number with next door\'s. We got their post, their pizza and very nearly their baby.',
  voxel: 'One computer, two controllers, one of them broken. You always gave me the good one. I did notice.',
  ink: 'The night before the coast you knocked my ink over the map. We got there by a road you had drawn in yourself.',
  balloons: 'You let go of the balloon on purpose. You said it had somewhere to be.',
  gears: 'We took Grandad\'s clock apart to find the ticking. We had eleven pieces left over, and it ran better.',
  ice: 'The pond held me and it did not hold you. You came up laughing. I have never told Mum.',
  theatre: 'You were Third Sheep. You forgot your only word. So I stood up, at the back, in front of everybody, and I baaed.',
  lava: 'That lamp took an hour to warm up. We used to lie on the floor and say what the shapes were. You always said: car.',
  powercut: 'The car died in the forest, and you told me the eyes were only moths. You held my hand, though. For the moths.',
  fall: 'We were stuck in the hospital lift, the time Nan was in. You told jokes for forty minutes so that nobody would look down.',
  train: 'The night train, top bunk. You asked me if it knew where it was going, and I said yes. I had no idea either.',
  circuit: 'You took my radio apart and put it back together as a giraffe. It still got the news.',
  choir: 'The back row of the church. We were the only ones who did not know the words. You sang the loudest.',
  tide: 'The last warm day. The dog stood on the board, and you stood in the water and held it steady for an hour.',
  hen: 'They let you mind the school eggs for one weekend. Three hatched. By Monday you had named them all Keith.',
  channel: 'When I could not sleep you used to sit outside my door and do all the voices off the television until I could.',
  globe: 'Dad brought us a snow globe from an airport. He had not been there either. He just thought we would like some snow.',
  fort: 'Every sheet in the house, eleven chairs, and a sign that said NO MUMS. We slept in it for a week. Dad knocked on the blanket every time.',
  fair: 'You would only ride the horse on the inside, so that you could hold the pole with one hand and my sleeve with the other.',
  bones: 'We hid in the museum until it closed. You wanted to see if she moved. You said she had turned her head. I said I saw it too.',
  stars: 'I stuck them on your ceiling while you were asleep. You told everybody at school that our roof had come off.',
  lantern: 'You slept through midnight on my shoulder, with the dragon going past. I told you about it so often that you think you saw it.',
  opart: 'The wallpaper on the landing. If you stared at it, it crawled. You always made me walk on that side, so that it would get me first.',
  eyelids: 'On long drives you pressed your eyes shut and told me what was on. It was always tunnels. I said, tell me when there is a person in it.',
  loading: 'The library computer took four minutes to show one picture of the sea, from the top down. We guessed. You said: boat. It was a boat.',
  magiceye: 'Everybody in the shop could see the boat in that poster. You cried in the car, because all you could see was a door.',
  kites: 'You said, hold this for me, just for a second. It took me straight off the hill and into the Hendersons. I did not let go.',
  horizon: 'Then there was the year we did not speak. I still laid you a place. It was like having dinner next to a hole.',
};

/** Overheard rather than remembered: what is really going on in the room. */
export const TRUTH: Record<string, string> = {
  bossalarm: 'Your alarm goes off every morning at seven. I have been telling it you are not in.',
  bossmoon: 'You can see the moon from that bed. You have been arguing with it.',
  bossexam: 'You sat up last night and said "Keith", very firmly, as if somebody had asked.',
  bosssheep: 'I tried counting sheep for you. You corrected me.',
  bosslull: 'You said "no, thank you" in your sleep. Very politely. Then you said it again, and not politely.',
  commute: 'Your work rang. I said you could not come to the phone, you were driving.',
  backstage: 'I know about the ceiling. I started painting it the week you stopped calling and then I never felt like finishing.',
};

/** Heard from below, on the way back in. */
export const SURFACE: readonly string[] = [
  'You open your eyes for a second. Somebody turns the pillow over. Off you go again.',
  '"Mind the kerb," says somebody, quite close.',
  'A hand on your forehead. Then a sound like somebody writing down a number.',
  'It is dark, and then there is a glass of water, and then it is a road.',
  '"You were doing the engine noise," says somebody.',
  'The ceiling needs painting. You think that, clearly, and then you are asleep.',
  'Somebody is humming the bit of a song that you both know, and stopping where you both stop.',
  '"Not yet," says somebody. They do not sound worried. They sound like somebody not sounding worried.',
  'You say "are we nearly there". Somebody laughs, and then blows their nose.',
  'A page turns. Somebody has been reading aloud and has not stopped for you.',
];

/** What the other one says when a dream begins, night by night. */
export const LULL: readonly (readonly string[])[] = [
  ['Mind your hands. Oh. You cannot.', 'Shh. It is only a road.', 'You were nearly up. We cannot have that.', 'This one is nicer. Stay in this one.', 'I have hundreds of these.'],
  ['Do you hear that? No. Good.', 'She has gone home. They do go home.', 'It is so quiet here. Is it not quiet?', 'That was the wind. It said nothing about you.', 'I turned her down a little.'],
  ['You could always ask me to stop. Go on. Ask.', 'Nobody is waiting for you to speak.', 'You had a year to say it.', 'Cat got it? I have got it.', 'Every word you had is in here somewhere, under a carpet.'],
  ['Do not look up.', 'It is dark out there as well, you know.', 'I drew this one for you. Look at it properly.', 'You would not like what the light does to the room.', 'Close them. There.'],
  ['You are hurting me.', 'What do you think is up there? A chair. A person in a chair.', 'I never once left. Remember that.', 'She stopped laying the table in March.', 'One more. Have one more with me.', 'It was only ever supposed to be quiet.'],
];

/** The voice, bent by the fever. */
export const VOICE: readonly string[] = [
  'You have been driving for either four minutes or since birth.',
  'The passenger seat is humming.',
  'If you can read this, you are not lucid.',
  'Your mother called. The road answered.',
  'Next exit: also this road.',
  'Please keep your hands inside the metaphor.',
  'You left the oven on in a house you have never lived in.',
  'The speed limit is a feeling.',
  'That one looked like your old teacher.',
  'You know the way. You have never been here.',
  'There will be a test. You are not wearing trousers.',
  'The horizon has asked for some space.',
  'Everything is fine. Everything is teeth.',
  'In two hundred metres, forgive somebody.',
  'Recalculating. Recalculating. Have you tried not knowing.',
  'Somebody has put a hat on the sun. It suits it.',
  'You are being overtaken by a feeling from 1998.',
  'Roadworks ahead. The road works. That is all the sign says.',
  'Your seat belt has started a book club.',
  'The glove compartment contains one glove and one compartment.',
  'You check the mirror. The mirror checks you.',
  'Whoever is steering is doing a lovely job.',
  'This is the scenic route. The other one was also scenic, but it had opinions.',
  'A sign says WELCOME TO, and leaves it there.',
  'You have reached the end of the map. It continues on the other side, in crayon.',
  'There is a biscuit in the door pocket. There has always been a biscuit.',
  'The satnav would like to talk about your childhood.',
  'Caution: children. Caution: former children.',
  'A small aeroplane overtakes you on the inside.',
  'You are now leaving somewhere. Thank you for driving somewhere carefully.',
  'The windscreen wipers are applauding, but slowly.',
  'Somewhere, a kettle is thinking about you.',
  'Your left indicator has been on since Easter.',
  'That was not a bump. That was a bump\'s understudy.',
  'Do not worry about the wheel. There are three others.',
  'The clouds are a bit much today, aren\'t they.',
  'If anybody asks, we were home by ten.',
  'You could stop for chips. There is nothing to stop you stopping for chips, except the road.',
  'A lorry goes by carrying one enormous pea.',
  'The radio only gets Thursday.',
  'You have left your body in a warm place and taken the car.',
  'I would not lick that.',
  'The hard shoulder is only shy.',
  'Objects ahead may be uncles.',
  'You are making excellent time. It is not very good time, but there is a lot of it.',
  'Yes, it is meant to do that. No, I do not know what it is.',
];

/** Plain sentences that slip through. More of them, the more windows are lit. */
export const LEAKS: readonly [number, string][] = [
  [1, 'Can you hear me?'],
  [1, 'Drink a bit of this. Just a bit.'],
  [3, 'Your hands are doing the steering again.'],
  [3, 'I will change the cloth. Hold on.'],
  [5, 'Where was I. The jellyfish.'],
  [6, 'You are smiling. What is it doing now, the road?'],
  [8, 'Thirty-nine point four. That is better than it was.'],
  [10, 'I never finished telling you this one.'],
  [12, 'It is Wren. I am just here.'],
  [14, 'You should have rung. I would have come and got you.'],
  [16, 'I should have rung.'],
  [18, 'You asked if you were late. You were holding your keys.'],
  [20, 'It is getting light. Can you see that, in there?'],
  [22, 'I put the window on. It is the only one on the street.'],
  [24, 'You can stop driving. You do not have to, but you can.'],
];

/** More to say in each dream. */
export const MORE: Record<string, readonly string[]> = {
  home: ['Count the stitches. No, do not count the stitches.', 'The moon is only resting its eyes.', 'You could turn back. There is no back. It is a very big duvet.', 'Somebody has ironed the hills.'],
  jelly: ['That one is pregnant with a lamp.', 'You owe somebody a biscuit.', 'They sting, but emotionally.', 'Please do not hug the lights.', 'It is not the sea. It only smells of a holiday.'],
  iris: ['Can you read the bottom line? It says YOU KNOW WHAT YOU DID.', 'Better with the first lens, or the second? Or the volcano?', 'It has seen your handwriting.', 'Own up to something small. It might help.'],
  canyon: ['Floor nine. Floor nine again. Floor nine, but sideways.', 'Somebody has been sick in a hat.', 'You have parked on the ceiling. That is a different ticket.', 'Down has gone round the corner for a minute.'],
  piano: ['Left hand only, please.', 'That was a B flat. That was a pothole. That was both.', 'Your thumb is on the A forty-something.', 'The page turner has fallen in.'],
  cereal: ['There is a duck in this. There was always going to be a duck in this.', 'You are what floats.', 'It has gone a bit soft on the left.', 'Eat round the traffic.'],
  drowned: ['Next stop, Canal Street. Mind the canal.', 'Second stair. Third stair. Attic.', 'The post still comes, but it is all cod.', 'Wave at the boats. It is only manners.'],
  wax: ['Make a wish. Not that one.', 'You are eleven, and four, and seventy.', 'The lights will be back in a minute, says everybody, for two days.', 'Do not blow. Whatever happens, do not blow.'],
  origami: ['Dear parent or guardian. Whoosh.', 'This side up. No, this one.', 'You have been folded wrong, but nicely.', 'Nobody ever came to parents\' evening.'],
  clocks: ['It saves time, not going.', 'Two hands, ten to two. Same as you.', 'There is all the time in the world. It is mostly under that hill.', 'You are early, for a Tuesday, in the past.'],
  storm: ['Let your head hang off the end. There. Now it is right.', 'You will get your ankles wet from above.', 'The puddles are leaving. They had a lovely time.', 'It is not raining cats. It is returning them.'],
  market: ['Would the owner of a small child please come to the trolleys.', 'There is somebody in the trolley park and he says he is driving.', 'Unexpected feeling in bagging area.', 'We are out of eggs. We are out of doors. We are out of aisle.'],
  parlour: ['Shake hands with the vicar. Go on.', 'This is the good carpet.', 'The sofa remembers everybody.', 'Do not touch the lamp. The lamp said so.'],
  office: ['APPROVED.', 'Peter has been approved.', 'Please hold. Please hold on. Please hold on tight.', 'The meeting is about you, but it is mostly biscuits.', 'Somebody has stamped your arm.'],
  molar: ['Just a little scratch. Just a little cathedral.', 'Do not bite. Oh, well done.', 'You may feel some geography.', 'He says you have a lovely big road.'],
  pulse: ['We have found the marble.', 'We have found the button.', 'Good news about the shed.', 'Take a deep road and hold it.'],
  knit: ['She has dropped a stitch. Go round it.', 'It is four metres long and it is not finished.', 'It will be lovely and warm once it stops moving.', 'Knit, purl, handbrake.'],
  pinball: ['He is giving us another go because of your face.', 'You did not break it. It was like that. It was a bit like that.', 'Extra ball. Extra car. Extra you.', 'The whole pier has gone dark. Run.'],
  library: ['That will be nine pounds.', 'You were not finished with it.', 'In this chapter somebody is late and somebody is waiting.', 'Please do not fold the corners of the driver.'],
  fungus: ['Knock first.', 'Nobody in. Try the next one.', 'It will open when it knows you.', 'This one is a door. This one is a dinner.'],
  suburb: ['That is not our post. Leave it. All right, open it.', 'Number twelve is number fourteen again.', 'Somebody has delivered us a baby.', 'Smile, they are above us.'],
  voxel: ['You have the good controller.', 'Player two has left the garden.', 'Blow on it. It never helps. Blow on it.', 'There are sixteen of everything here, including you.'],
  ink: ['You are not on the map. You are drawing the map.', 'Do not tell her about the ink.', 'Left at the blot.', 'There was no road here yesterday evening.'],
  balloons: ['It had somewhere to be.', 'If you love something, hold the other end.', 'We are mostly string.', 'That one has your birthday on it.'],
  gears: ['Eleven pieces left over. It is probably fine.', 'We never found the ticking.', 'It runs better without that bit. Everybody does.', 'Put your ear against it. There. That is you.'],
  ice: ['Do not tell Mum.', 'It will hold. It held me.', 'Come up laughing. That is the trick.', 'You are wearing your sister\'s gloves.'],
  theatre: ['Your line is "baa".', 'Third Sheep, that is your cue.', 'Somebody at the back is standing up.', 'You were very good. You were very quiet, but you were very good.'],
  lava: ['What is that one? A car. What is that one? A car.', 'Give it an hour.', 'It is a whale. It is a boot. All right, it is a car.', 'The floor is comfy. Stay on the floor.'],
  powercut: ['Only moths.', 'Hold my hand. For the moths.', 'It is not dark. The light is just elsewhere.', 'Somebody is out there with a torch and no idea.'],
  fall: ['Do you know any jokes?', 'A horse walks into a lift.', 'Nobody look down. Everybody look at me.', 'Eleven thousand. Eleven thousand. Have you heard the one about the parrot.'],
  train: ['Does it know where it is going? Yes.', 'No idea. But say yes.', 'Top bunk. No swapping.', 'The sandwiches are from before.'],
  circuit: ['And now the news, from a giraffe.', 'There is one screw left. It can be a hat.', 'It was a radio when I went to bed.', 'Lions, fourteen to sixteen volts.'],
  choir: ['You do not have to know the words.', 'Just open your mouth and mean it.', 'Everybody has turned round. Louder.', 'That was not in the hymn. It is now.'],
  tide: ['Hold it steady. He is concentrating.', 'One more hour and then chips.', 'There is sand in the afternoon.', 'He is a very good dog and he knows about waves.'],
  hen: ['This one is Keith.', 'This one is also Keith.', 'Do not tell the school.', 'Keith, no.', 'It is warm in the cupboard. That is where they like it.'],
  channel: ['Do the weather one again.', 'And in other news, go to sleep.', 'I can hear you doing the voices.', 'Over to our correspondent, who is outside your door in pyjamas.'],
  globe: ['It says somebody\'s name on the bottom and it is nearly yours.', 'He has not been there either.', 'More snow. He thought we would like some snow.', 'Put it down gently. There are people in it.'],
  horizon: ['There is a place laid. It has been laid all year.', 'You do not have to say sorry to a hole.', 'It gets quieter the closer you get. That is not the same as peaceful.', 'Turn round. It is only a year wide.'],
  fort: ['No mums. It says so on the sheet.', 'Dad is outside. He is knocking on the blanket.', 'The lava is only the carpet. Do not tell the carpet.', 'That is a rabbit. That is a dog. That is your elbow.'],
  fair: ['Hold my sleeve.', 'Inside horse. It has to be the inside horse.', 'One more go. We have one more token and it is a button.', 'Your ears have popped. So has the balloon.'],
  bones: ['She turned her head. I saw it too.', 'Hide behind the pots.', 'Nobody will come before nine.', 'It is all right. She only eats people who dawdle.'],
  opart: ['That one is not turning either.', 'She said, do not touch the wall. The wall said nothing.', 'Look straight ahead. They only move when you are not looking.', 'You can lie down if the floor does it first.'],
  eyelids: ['What is on? Tunnels again?', 'Open them when we get there.', 'There is somebody at the end of this one. No. It is a lamp.', 'You are pressing too hard.'],
  loading: ['It has got as far as the sky.', 'Do not touch anything. It is thinking.', 'It could still be a horse.', 'If somebody rings, we lose the sea.'],
  magiceye: ['What do you mean, a door?', 'Let your eyes go soft. Softer. That is asleep.', 'Everybody else has gone to the car.', 'Do not tell them what you see. Tell me.'],
  stars: ['The roof has come off.', 'That one fell in your porridge.', 'Lights out. Now look.', 'You counted them. There was one more every night. That was me.'],
  lantern: ['It is going past now. You are missing it.', 'He will never sleep through that. He is sleeping through that.', 'Your head weighs as much as a car.', 'Happy new one. Go back to sleep.'],
  kites: ['Just for a second.', 'Do not let go. I did not let go.', 'Hello, Mrs Henderson.', 'It wants to go home. It lives up there.'],
  bossalarm: ['He is not in!', 'It is seven. It has been seven before. It got over it.', 'Tell it I said no.'],
  bossmoon: ['Do not take that from a moon.', 'It started it.', 'You are winning. The moon says you are not. You are.'],
  bossexam: ['Is it Keith? Say Keith.', 'Look at somebody else\'s road.', 'Pens down. Cars up.'],
  bosssheep: ['Nineteen. No. Start again.', 'That was the same one going round.', 'You missed one. It is behind you. It is cross.'],
  commute: ['Mind how you go.', 'Seasonal greetings from your employer.', 'You have used all your holiday.'],
  backstage: ['Do not lean on the sky.', 'Somebody will be along to finish this.', 'It is only one coat so far.'],
};

/** Things said when something happens. Rare enough to stay funny. */
export const REACT = {
  crash: ['That was load-bearing.', 'You have met a thing.', 'It was more surprised than you.', 'Ow, says the car, in your voice.', 'We will not mention that to the insurance.', 'Bless you.', 'The thing would like your name and address.', 'Left. I said left. I did not say left, but I thought it.'],
  lastEye: ['One eye left. Make it look at something nice.', 'Careful now. You are nearly awake.', 'Shh. Shh. Stay asleep a bit longer.'],
  fall: ['You fell. You always land in the same place.', 'That was not road. Easy mistake.', 'Gravity sends its regards.', 'Down, and then not down. Good.'],
  close: ['You could have posted a letter through that.', 'It felt that. You felt that. Nobody is going to talk about it.', 'Your paint is thinner than it was.', 'Show-off.', 'Any closer and you would have to marry it.'],
  rings: ['All of them. Look at you.', 'Threaded like a needle.', 'The rings would like you to come again.', 'Somebody claps, once, very loudly.'],
  noRings: ['You went to the ring shop and came back with air.', 'The rings waved. You did not see.', 'Hands off the wheel once you are up. The ramp knows the way.'],
  air: ['You are allowed to come down whenever you like.', 'Technically this is flying. Do not tell the road.', 'Long enough for a sandwich.'],
  delirium: ['Forty-two. That is not a temperature, that is an address.', 'Nothing is solid. Off you go.', 'You are the thing now. Let them do the swerving.'],
  rail: ['That is the edge. It is there on purpose.', 'The rail is not a friend. It is more of a colleague.'],
  missed: ['The door went by. There will be another one, further on.', 'You drove past it. It is all right. It is patient.'],
  gone: ['There was a door in that one. Next time.'],
} as const;

/** Wren, on the last road. Seconds, then words. */
export const DRIVE_HOME: readonly [number, string][] = [
  [3, 'Oh. Look at that. You have gone a better colour.'],
  [11, 'It is not a dream one, this. It is only the road to my house.'],
  [19, 'That is the real piano. It was never that long. You just had short arms.'],
  [27, 'I have been through all of them now. The duck, the flood, the sheep. Twice, some of them.'],
  [35, 'I did not know what else to do. You kept driving. So I kept talking.'],
  [43, 'We had about thirty good years and one stupid one. I would like that written down.'],
  [51, 'I do not even know what I was cross about. I do. It does not matter. I do, though.'],
  [59, 'Thirty-seven point one. Look at you.'],
  [67, 'It is just here, on the right. The one with the window on.'],
  [73, 'Slow down. That is it. You can let go of the wheel.'],
];

/** What it says when a window hits it, first to last. */
export const HURT: readonly string[] = ['She made that one up.', 'Stop that. That is loud.', 'I had put that one away.', 'You were happy down here.', 'Who sat with you? I did. I sat with you.', 'It is so bright.', 'Robin. Please.'];

/** She has his hand. It is not much, but it is most of the time enough. */
export const CAUGHT: readonly string[] = ['I have got you.', 'Up you come.', 'Not that way. This way.', 'Hold on to my sleeve.', 'I am not going anywhere.', 'Again. It is all right. Again.'];

/** Wren, once he can hear her. The window is on the left, the right, or straight ahead. */
export const CALLS = { left: ['Left. Left a bit.', 'Over here. Your left.'], right: ['Right. The other right.', 'This side. Your right.'], ahead: ['There. Straight ahead. That is it.'] } as const;

/** What the first drive says, with the player's own keys in it. */
export function lesson(step: StepId, b: Bindings, how: 'keys' | 'pad' | 'touch' | 'tilt'): { do: string; why: string } {
  const pad = how === 'pad';
  const lean = how === 'tilt';
  const t = how === 'touch' || lean;
  switch (step) {
    case 'steer': return { do: lean ? 'Lean it to the side, like a steering wheel' : t ? 'Hold the left or right side of the screen to steer' : `Steer with ${spoken(b, 'left', pad)} and ${spoken(b, 'right', pad)}`, why: 'Fetch the lights on both sides. Every light is a little push.' };
    case 'jump': return { do: lean ? 'Tap the left side to jump' : t ? 'Swipe up to jump' : `Jump with ${spoken(b, 'jump', pad)}`, why: 'Hold it for a high jump, tap it for a hop. Clear the bar.' };
    case 'boost': return { do: lean ? 'Hold the right side to boost, or hammer it' : t ? 'Hold both sides to boost' : `Hold ${spoken(b, 'boost', pad)} to boost, or hammer it`, why: 'There is always more. Every quick press is a kick of its own, and they add up. The little rocket, bottom right, shows how fast you are.' };
    case 'near': return { do: 'Now pass one of these as close as you dare', why: 'Near misses start a chain. Keep it going and it pays more and more. Crash, and it is gone.' };
    case 'ramp': return { do: lean ? 'Take the ramp, then hold it level' : 'Take the ramp, then let go of the wheel', why: 'It carries you through the rings by itself. Catch all three and you come out flying.' };
    case 'eyes': return { do: 'Top right: your three eyes', why: 'Every crash shuts one. With all three shut you are pulled under, back to the start of the dream. A new dream opens one again, and so does clean driving.' };
    case 'fever': return { do: 'Bottom left: your fever', why: 'It multiplies your score. At 42 degrees you go straight through everything for eight seconds.' };
    case 'window': return { do: 'That door is what you are here for. Straight through it', why: 'Every dream has one, and behind it is something you have locked away. After the night you see what it was. Whoever waits at the end gets weaker with every second door.' };
  }
}

export const actionName = (a: keyof typeof ACTION_NAMES): string => ACTION_NAMES[a];
