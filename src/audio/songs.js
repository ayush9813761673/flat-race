// The songs of music.js, written down as plain data.
// chords: [steps from the root, kind]. Drums are 16 places in a bar: x hits, o hits softly. lead: how many places of a bar have a note.
export const SONGS = [
  { name: 'Night drive', bpm: 108, root: 45, chords: [[0, 'min'], [-4, 'maj'], [3, 'maj'], [-2, 'maj']], kick: 'x...x...x...x...', snare: '....x.......x..o', hat: '..x...x...x...x.', bass: 'x.xxx.xxx.xxx.xx', lead: 0.55, wave: 'square', seed: 5 },
  { name: 'Festival', bpm: 124, root: 48, chords: [[0, 'maj'], [7, 'maj'], [-3, 'min'], [5, 'maj']], kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x.x.x.', bass: '..x...x...x..xx.', lead: 0.45, wave: 'triangle', seed: 21 },
  { name: 'Sideways', bpm: 132, root: 41, chords: [[0, 'min'], [0, 'min'], [1, 'maj'], [-2, 'min']], kick: 'x..x..x...x..x..', snare: '........x......o', hat: 'x.x.x.xxx.x.xxx.', bass: 'x..x..x...x..x..', lead: 0.7, wave: 'bell', seed: 9 },
  { name: 'High pass', bpm: 168, root: 43, chords: [[0, 'min'], [3, 'maj'], [-2, 'maj'], [5, 'min']], kick: 'x.........x.....', snare: '....x..o.o..x..o', hat: 'x.x.x.x.x.x.x.x.', bass: 'x.....x...x...x.', lead: 0.35, wave: 'sawtooth', seed: 33 },
];
