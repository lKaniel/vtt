// Words for formula fields: what a suggested word reads, and the note under
// a formula with a word it can't read.

export const EN_FORMULA = {
  'formula.reads.str': 'Strength modifier',
  'formula.reads.dex': 'Dexterity modifier',
  'formula.reads.con': 'Constitution modifier',
  'formula.reads.int': 'Intelligence modifier',
  'formula.reads.wis': 'Wisdom modifier',
  'formula.reads.cha': 'Charisma modifier',
  'formula.reads.mod': 'the attack’s ability modifier',
  'formula.reads.prof': 'proficiency bonus',
  'formula.reads.level': 'character level',
  'formula.damageType': 'damage type',
  'formula.die': 'die',
  'formula.didYouMean': '"{word}" isn’t a word this formula knows. Did you mean {closest}?',
  'formula.use': 'Use {closest}',
  'formula.unknown': '"{word}" isn’t a word this formula knows. {known}',
  'formula.known.damage': 'It reads damage types and str, dex, con, int, wis, cha, mod, prof, level.',
  'formula.known.hit': 'It reads str, dex, con, int, wis, cha, mod, prof, level.',
  'formula.known.typed': 'Name a damage type after each part, like 2d6 poison.',
  'formula.known.dice': 'Write only dice and numbers, like 2d6+3.',
} as const;
