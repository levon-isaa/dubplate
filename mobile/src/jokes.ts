import type { Vibe } from './audio/techno';

// What the scan screen says when a scan is clearly not techno (src/audio/techno.ts). Dry, like a bouncer at a
// techno club. title: the big line. text: one or two short lines. mark: on the art tile instead of "?".
type Joke = { title: string; text: string };
const JOKES: Record<Exclude<Vibe, 'techno' | 'unsure'>, Joke[]> = {
  talk: [
    { title: 'That is people talking.', text: 'We hear words, not a kick drum. Get closer to the speakers, or ask them to whisper.' },
    { title: 'Nice chat. No kick.', text: 'Dubplate only listens to techno. This sounds like the queue outside.' },
    { title: 'Words are not techno.', text: 'Unless they are whispered over a 909. Move closer to the music and try again.' },
  ],
  rap: [
    { title: 'Bars, not kicks.', text: 'Respect to the flow. But this door only opens for techno.' },
    { title: 'Not on the list.', text: 'Rap is great. It just does not get past this bouncer. Dubplate is for techno only.' },
    { title: 'Wrong club, friend.', text: 'Too many rhymes, not enough kick drum. Try the basement next door.' },
  ],
  vocals: [
    { title: 'This is not a dubplate. This is a wedding.', text: 'Too many words, not enough kick. Dubplate only knows underground techno.' },
    { title: 'Lovely chorus. Wrong basement.', text: 'Dubplate is strictly for techno. The kind with no chorus.' },
    { title: 'Save it for karaoke.', text: 'We only ID techno. The darker the room, the better.' },
  ],
  guitar: [
    { title: 'Guitars stay in the cloakroom.', text: 'Dubplate only knows techno. Come back when the kick drum starts.' },
    { title: 'Rock is fine. Somewhere else.', text: 'This app only speaks drum machine. Strictly techno.' },
    { title: 'Is that a guitar solo?', text: 'The bouncer said no. Dubplate is for underground techno only.' },
  ],
  acoustic: [
    { title: 'Beautiful. Also, not techno.', text: 'Real instruments are lovely. This app only speaks drum machine.' },
    { title: 'Very classy. Not very techno.', text: 'Dubplate only IDs underground techno. Find a darker room and scan again.' },
    { title: 'No strings attached, please.', text: 'Strictly techno here. Bring a kick drum next time.' },
  ],
};

// The same scan always gets the same joke (k: the scan's number).
export function joke(v: Vibe, k: number): Joke & { mark: string } {
  const list = v === 'techno' || v === 'unsure' ? JOKES.talk : JOKES[v];
  return { ...list[Math.abs(k) % list.length], mark: '4/4?' };
}
