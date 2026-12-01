import { seedDefaultWordsIfEmpty, seedRandomWordsIfEmpty } from "./index";

const undercoverCount = seedDefaultWordsIfEmpty();
const randomWordCount = seedRandomWordsIfEmpty();
console.log(
  `[db:seed] word_pairs ready (${undercoverCount} pasangan kata), random_words ready (${randomWordCount} kata acak).`,
);
