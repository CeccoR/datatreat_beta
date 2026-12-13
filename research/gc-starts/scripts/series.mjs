/* The user's files as two instruments (the user's account: the November runs were made with the
   split at 1:1 instead of 2:1, so their peaks are wider) and the standards: [name, test on a file's
   name]. The start rule is the same for both; its results are reported for each. */
export const SERIES = [
  ['A (split 2:1: 2026.03.*, HG)', name => /^(2026\.03|HG)/.test(name)],
  ['B (split 1:1: 2026.11.*)', name => /^2026\.11/.test(name)],
  ['standards', name => /^CALS/i.test(name)],
];
