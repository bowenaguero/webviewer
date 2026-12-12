export const START_OVER_QUIPS = [
  'Bye bye.',
  'Evidence? What evidence?',
  'Clean slate.',
  'Nothing to see here.',
  'Case closed.',
  'Trail gone cold.',
  'All traces cleared.',
  'Wiped. No logs, no regrets.',
  'Poof.',
  'Fresh start, fresh hunt.',
  'Gone without a trace.',
  'Back to square zero.',
  'Memory wiped. Mission over.',
];

export function pickQuip(previous, random = Math.random) {
  const options = START_OVER_QUIPS.filter((quip) => quip !== previous);
  return options[Math.floor(random() * options.length)];
}
