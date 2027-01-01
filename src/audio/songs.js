// The songs of music.js, written down as plain data.
// chords: [steps from the root, kind]. Drums are 16 places in a bar: x hits, o hits softly. lead: how many places of a bar have a note. run: the sound of the small notes that run along.
export const SONGS = [
  { name: 'Night drive', bpm: 108, root: 45, chords: [[0, 'min'], [-4, 'maj'], [3, 'maj'], [-2, 'maj']], kick: 'x...x...x...x...', snare: '....x.......x..o', hat: '..x...x...x...x.', bass: 'x.xxx.xxx.xxx.xx', lead: 0.55, wave: 'square', run: 'triangle', seed: 5 },
  { name: 'Festival', bpm: 124, root: 48, chords: [[0, 'maj'], [7, 'maj'], [-3, 'min'], [5, 'maj']], kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x.x.x.', bass: '..x...x...x..xx.', lead: 0.45, wave: 'triangle', run: 'square', seed: 21 },
  { name: 'Sideways', bpm: 132, root: 41, chords: [[0, 'min'], [0, 'min'], [1, 'maj'], [-2, 'min']], kick: 'x..x..x...x..x..', snare: '........x......o', hat: 'x.x.x.xxx.x.xxx.', bass: 'x..x..x...x..x..', lead: 0.7, wave: 'bell', seed: 9 },
  { name: 'High pass', bpm: 168, root: 43, chords: [[0, 'min'], [3, 'maj'], [-2, 'maj'], [5, 'min']], kick: 'x.........x.....', snare: '....x..o.o..x..o', hat: 'x.x.x.x.x.x.x.x.', bass: 'x.....x...x...x.', lead: 0.35, wave: 'sawtooth', run: 'triangle', seed: 33 },
  { name: 'Redline', bpm: 174, root: 40, chords: [[0, 'min'], [-4, 'maj'], [-2, 'maj'], [-5, 'min']], kick: 'x.........x.x...', snare: '....x..o....x..o', hat: 'x.xxx.x.x.xxx.x.', bass: 'x..x..x.x..x..x.', lead: 0.42, wave: 'sawtooth', run: 'sawtooth', seed: 47 },
  { name: 'Apex', bpm: 126, root: 46, chords: [[0, 'min'], [3, 'maj'], [-4, 'maj'], [-2, 'maj']], kick: 'x...x...x...x..o', snare: '....x.......x...', hat: '..x...x...x...xx', bass: '..xx..xx..xx..xx', lead: 0.5, wave: 'sawtooth', run: 'square', seed: 58 },
  { name: 'Monsoon', bpm: 98, root: 43, chords: [[0, 'min'], [-2, 'maj'], [-4, 'maj'], [-5, 'maj']], kick: 'x.....x...x.....', snare: '....x.......x..o', hat: 'x.x.x.xxx.x.x.x.', bass: 'x..x..x...x..x..', lead: 0.6, wave: 'square', run: 'triangle', seed: 71 },
];
