import { NIGHTS } from './nights';

/**
 * What is behind the doors: the year he has locked away. One door in every dream of the story, in the order of the nights.
 * A door he has driven through says what happened. One that is still shut is filled in by the Lull, who has a kinder version
 * of everything, and it is never true.
 *
 * SPOILERS. The whole of it, for whoever changes a line:
 * Robin owed money and drove a van for Lull & Sons, removals, who take away people who ring and ask to be taken. Always at ten
 * to two. Three rules: never be late, never talk, never open the back. On the ninth run somebody in the back had changed their
 * mind and knocked, three and then two, for nineteen miles. He turned the radio up. It was the way Dad always knocked. Dad was
 * ill and had not wanted to be watched. Robin never told Wren, and that is why they did not speak for a year. He spent it
 * looking, and found an empty chair by a lake: Dad got out. He also found the next name in the book. It was Wren's. So he drove
 * all night with a fever to get there before the van did, and knocked, three and then two. She already had her coat on. She has
 * sat by his bed ever since, so she has not gone anywhere. "Am I late?" "No. You got here on the first night."
 */
export interface Chapter {
  /** The dream its door stands in. */
  id: string;
  n: number;
  night: number;
  title: string;
  /** What happened. Robin says it. */
  truth: readonly string[];
  /** What the Lull says happened. */
  lie: readonly string[];
}

type Entry = readonly [title: string, truth: readonly string[], lie: readonly string[]];

const BOOK: Record<string, Entry> = {
  // ---------------------------------------------------------------- the first night: the job
  cereal: ['The Envelope', ['I owed eleven thousand pounds. A man I had never met pushed an envelope across a table and said: can you drive?', 'I said yes. I did not ask what.'],
    ['You had an ordinary job. You delivered flowers.', 'Everybody was pleased to see you.']],
  fort: ['Lull & Sons', ['It said LULL AND SONS on the side. Removals. We take it quietly.', 'There were no sons.'],
    ['It was a blue van. Or it was green. It does not matter.', 'You never drove it.']],
  suburb: ['Three Rules', ['Three rules. Never be late. Never talk to them. Never open the back.', 'I only ever broke one.'],
    ['There were no rules. Nobody asked you for anything.', 'Sleep.']],
  parlour: ['Ten to Two', ['Always the same hour. Ten to two. A street, one window with the light on, and somebody who came out and got into the back by themselves.', 'They never brought a bag.'],
    ['The houses were empty. You moved sofas.']],
  knit: ['The Lake Road', ['Forty miles, to a big house on a lake. The back doors opened, the back doors closed, and I drove home with nobody.', 'I told myself it was a hotel.'],
    ['It was a hotel.']],
  lava: ['The Knock', ['The ninth run. Somewhere on the lake road, something in the back knocked.', 'I turned the radio up.'],
    ['It was the exhaust. You did nothing wrong.', 'You did nothing.']],

  // ---------------------------------------------------------------- the second night: who it was
  piano: ['Again', ['Three, and then two. It did not stop. It went on for nineteen miles.', 'I know, because I counted the songs.'],
    ['There was music. You remember the music.']],
  train: ['The Level Crossing', ['I had to wait for a train. With the engine off you could hear there was a voice. It was very polite.', 'It said: I am so sorry. I have changed my mind.'],
    ['It said thank you. They always say thank you.']],
  fair: ['On Time', ['I looked at the clock. If I opened those doors, I would be late.', 'I was not late.'],
    ['You were kind to them. And you were on time.']],
  choir: ['They Ring Us', ['I asked him once what happens to them. He said, nobody is taken, Robin. They ring us.', 'People get so tired. We are only the quiet.'],
    ['He never said that.', 'Although it is true.']],
  theatre: ['Something for the Driver', ['That week there was more in the envelope. He said the passenger had wanted me to have something.', 'It was a watch. It had stopped at ten to two.'],
    ['It was only a watch. There are a great many watches.']],
  channel: ['Three, Then Two', ['When we were small we built a fort out of sheets, and nobody was allowed in. Dad always knocked on the blanket first.', 'Three. And then two.'],
    ['Your father went away. Fathers do.', 'Nobody drove him.']],

  // ---------------------------------------------------------------- the third night: what he did not say
  iris: ['Have You Heard From Him', ['Wren rang. She said, Dad has gone out, and he has left his glasses. Have you heard from him?', 'I said no.'],
    ['She never rang. Nobody rang.']],
  loading: ['The Photograph', ['They had one good picture of him. He is wearing a paper hat. It was my birthday.', 'He is laughing at whoever is holding the camera.'],
    ['They stopped looking. Everybody stops looking.', 'It is a relief.']],
  library: ['Where Were You', ['A policewoman asked me where I had been on Tuesday night. I said: asleep.', 'I have thought about that word a lot.'],
    ['You were asleep.', 'You have always been asleep.']],
  office: ['The Drawer', ['I went there to say I was finished. He was very kind about it. He opened a drawer to find me a pen.', 'It was full of watches. They had all stopped at the same time.'],
    ['The drawer was empty. He shook your hand.']],
  opart: ['What the Doctor Said', ['In March a doctor had told Dad something, and he did not want us to have to watch. So he rang the number himself.', 'And then, on the lake road, he wanted to come home.'],
    ['He never changed his mind. He was glad.', 'Let him be glad.']],
  bones: ['A Table for Three', ['Every night Wren laid the table for three. Then one night she put down the forks, and said: Robin, you know something.', 'I picked up my keys. We did not speak for a year.'],
    ['She told you to go. She was glad of the room.']],

  // ---------------------------------------------------------------- the fourth night: looking
  jelly: ['No Hotel', ['I went back without the van. It is not a hotel. There is a lawn, and forty chairs on it, and all of them face the water.'],
    ['There was nothing there. Only the lake.', 'It is a lovely lake.']],
  kites: ['The People in the Chairs', ['They breathe. They do not turn round. I said I am looking for my father, and nobody turned round.', 'They all look as if somebody has just said shh.'],
    ['They are resting. Look how well they are resting.', 'There is a chair for you.']],
  eyelids: ['The Thirty-First Chair', ['One was empty. The cushion was still warm. Somebody had scratched the arm of it with a key.', 'Three lines. And then two.'],
    ['Nobody ever sat in that one.']],
  stars: ['The Book', ['He writes them all down. Name, street, ten to two, and then a word: delivered, delivered, delivered.', 'Next to Dad it said: lost. He had lost him. Dad got out.'],
    ['It said delivered.', 'You read it wrong. You were tired.']],
  lantern: ['A Year', ['So I drove. Every road around that lake, every night, for a year. I did not ring Wren.', 'What would I have said? I know he is alive, because I am the one who drove him there?'],
    ['You forgot about him. You forgot about her.', 'It was easy.']],
  magiceye: ['The Last Page', ['In October I broke in again and turned to the last page, to see who was next.', 'It was not a stranger.'],
    ['Do not read that page.']],

  // ---------------------------------------------------------------- the fifth night: the drive
  clocks: ['Her Handwriting', ['W. Hale. One light on. She had rung them herself. Dad gone, me gone, and a table for three.', 'The fourteenth, ten to two. It was the fourteenth.'],
    ['She does not need you.', 'She has made other arrangements.']],
  ice: ['Hands at Ten to Two', ['I had had a fever for a week. I could not feel my hands. So I put them at ten to two, where I could see them.', 'She did not pick up. I left the phone ringing on the seat.'],
    ['You should have stayed in bed.', 'You are in bed. Stay.']],
  powercut: ['The Other Headlights', ['On the coast road there was somebody behind me. It did not flash. It did not try to pass.', 'It was only going the same way.'],
    ['There is nobody behind you.']],
  gears: ['Never Be Late', ['He had taught me the rule himself. So I drove the way he had taught me.', 'I went through things. I do not think I touched the road.'],
    ['You have not gone anywhere.', 'Feel. It is a mattress.']],
  fall: ['The Doorstep', ['One light on. I got as far as the step. I could hear it turning into the street, and I could not find the bell.', 'So I knocked.'],
    ['You were late.']],
  horizon: ['She Had Her Coat On', ['She opened the door, and she had her coat on.', 'Behind me somebody switched off an engine, and began to wait.'],
    ['She had already gone.', 'There is only me.']],
};

/** All thirty, in the order they happened. */
export const CHAPTERS: readonly Chapter[] = NIGHTS.flatMap((night) => night.stops.map(({ id }) => ({ id, night: night.n }))).flatMap(({ id, night }, i) => {
  const e = BOOK[id];
  return e ? [{ id, n: i + 1, night, title: e[0], truth: e[1], lie: e[2] }] : [];
});

export const chapterOf = (id: string): Chapter | undefined => CHAPTERS.find((c) => c.id === id);

/** What the Lull has to say when a door goes. It does not like them. */
export const SLAMMED: readonly string[] = [
  'That was locked for a reason.', 'I put that away for you.', 'Close it. Close it.', 'You do not want that one.', 'I had only just got that shut.', 'You liked my version.',
  'That is going to let the cold in.', 'Do not look at the clock in there.', 'It hurts because you opened it.', 'I can fix that one. Go to sleep and I will fix it.', 'Nobody asked you to remember that.', 'Drive on. Drive on, there is nothing in it.',
];
