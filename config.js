// Quiz settings. This is the only file you need to edit.

// Paste your Google Apps Script web app link between the quotes.
// It ends in /exec. While this is empty, the quiz works but scores aren't saved.
const SCORE_URL = 'https://script.google.com/macros/s/AKfycbyzuK669KB1ArJeeBZGTA6vuWdNZapm20KZTy6qZSfbHpzjwtrNYE-WSm9ewHCz4Ux6YA/exec';

// How many questions to pick from each round (2 x 5 rounds = 10).
// Set it to 0 to pick from all 290 together and ignore rounds.
const PER_ROUND = 2;

// How many questions to pick when PER_ROUND is 0.
const TOTAL = 10;

// Correct answers needed to pass. 0 = no pass or fail, just a score.
const PASS_MARK = 0;

// Seconds to answer each question. 0 = no timer.
const SECONDS = 15;
