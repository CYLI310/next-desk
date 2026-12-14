// Everything callers say, and everything that can go wrong. Shared by server and client.

export const SERVICES = ['police', 'fire', 'medic', 'tow', 'critter'];
export const SERVICE_NAME = { police: 'POLICE', fire: 'FIRE', medic: 'MEDIC', tow: 'TOW', critter: 'CRITTER' };

// half: which map a landmark is on when the map is torn in two (5+ players).
export const PLACES = [
  { id: 'shrimp', name: 'GIANT SHRIMP', half: 0, near: 'THE GIANT SHRIMP', lines: [
    "I'M RIGHT UNDER THE BIG SHRIMP",
    "BY THE SEAFOOD PLACE THAT CLOSED",
    "THERE'S A HUGE PINK TAIL ABOVE ME",
    "IT'S THE ROOF WITH THE ANTENNAE. THE FOOD KIND"] },
  { id: 'wash', name: 'CAR WASH', half: 0, near: 'THE CAR WASH', lines: [
    "I'M BY THE BIG SPINNING BRUSHES",
    "EVERYTHING AROUND ME IS SOAPY",
    "I PAID FOR THE DELUXE WAX AND NOW THIS",
    "I DROVE IN DIRTY. I'M STILL IN HERE"] },
  { id: 'carts', name: 'CART RETURN', half: 0, near: 'THE CART RETURN', lines: [
    "I'M IN WITH THE SHOPPING CARTS",
    "WHERE YOU GET YOUR QUARTER BACK",
    "THE METAL CAGE WITH ALL THE BAD WHEELS",
    "WHERE PEOPLE ARE SUPPOSED TO RETURN THEM"] },
  { id: 'tower', name: 'WATER TOWER', half: 0, near: 'THE WATER TOWER', lines: [
    "UNDER THE TANK WITH THE SMILEY FACE",
    "BY THE TALL THING ON LEGS. IT'S GRINNING",
    "I'M AT THE BOTTOM OF A VERY LONG LADDER",
    "A BIG ROUND FACE IS DRIPPING ON ME"] },
  { id: 'horse', name: 'COIN HORSE', half: 1, near: 'THE COIN HORSE', lines: [
    "NEXT TO THE PONY THAT TAKES QUARTERS",
    "THE KIDDIE RIDE. IT WON'T STOP ROCKING",
    "I'M SITTING ON A VERY SMALL HORSE",
    "THE ONE WITH THE SADDLE AND THE COIN SLOT"] },
  { id: 'gorilla', name: 'INFLATABLE GORILLA', half: 1, near: 'THE GORILLA', lines: [
    "THE MATTRESS SALE. UNDER THE APE",
    "BY THE BIG GORILLA. HE'S LOSING AIR",
    "SOMETHING HUGE AND RUBBER IS WAVING AT ME",
    "YOU KNOW THE FAN THAT BLOWS UP THE MONKEY?"] },
  { id: 'bus', name: 'BUS STOP', half: 1, near: 'THE BUS STOP', lines: [
    "I MISSED THE LAST 14. I'M ON THE BENCH",
    "THE GLASS BOX WHERE NOTHING EVER COMES",
    "I'M UNDER THE SCHEDULE. IT'S A LIE",
    "WHERE YOU WAIT AND WAIT AND WAIT"] },
  { id: 'bins', name: 'DUMPSTERS', half: 1, near: 'THE DUMPSTERS', lines: [
    "OUT BACK WHERE THE BAKERY DUMPS BAGELS",
    "IT SMELLS LIKE LAST TUESDAY BACK HERE",
    "BEHIND THE STORES, WITH THE BIG LIDS",
    "I'M STANDING IN A LOT OF CARDBOARD"] },
];

// lines: [what the caller says, how the radio refers to it later]
export const TROUBLES = [
  { id: 'stuck', name: 'SOMEONE STUCK', half: 0, need: ['fire'], lines: [
    ['MY COUSIN IS INSIDE THE CLAW MACHINE', 'the cousin in the claw machine'],
    ["MY HEAD WENT IN THE RAILING. IT WON'T GO OUT", 'the man in the railing'],
    ['HE CLIMBED IN THE BABY SWING. HE IS FORTY', 'the man in the baby swing']] },
  { id: 'blaze', name: 'SOMETHING ON FIRE', half: 0, need: ['fire'], lines: [
    ["THE PRETZEL CART IS BURNING. SMELLS GREAT", 'the pretzel cart'],
    ["WE GRILLED IN THE TRUNK. IT'S A BIG GRILL NOW", 'the trunk barbecue'],
    ['MY VAPE WENT OFF LIKE A ROMAN CANDLE', 'the vape']] },
  { id: 'goose', name: 'ANGRY GOOSE', half: 0, need: ['critter'], lines: [
    ["IT HISSES WHEN I MOVE. IT HAS A LONG NECK", 'the goose'],
    ['A BIRD HAS MY WALLET AND IT WANTS MORE', 'the goose with the wallet'],
    ["IT'S HONKING AND IT'S NOT A CAR", 'the goose']] },
  { id: 'fight', name: 'FIST FIGHT', half: 0, need: ['police', 'medic'], lines: [
    ['TWO DADS ARE SWINGING OVER ONE PARKING SPOT', 'the two dads'],
    ['THE MASCOTS ARE PUNCHING EACH OTHER', 'the mascots'],
    ['SHE HIT HIM WITH A FROZEN TURKEY. TWICE', 'the turkey lady']] },
  { id: 'theft', name: 'STOLEN THING', half: 0, need: ['police'], lines: [
    ['A MAN IS WALKING OFF WITH MY WHOLE DOOR', 'the man with the door'],
    ['SOMEBODY TOOK MY TIRES. JUST THE AIR THOUGH', 'the air thief'],
    ['HE LEFT WITH NINE ROTISSERIE CHICKENS', 'the chicken man']] },
  { id: 'faint', name: 'PASSED OUT', half: 0, need: ['medic'], lines: [
    ['HE SAW THE RECEIPT AND FELL OVER', 'the man with the receipt'],
    ["GRANDMA'S ON THE FLOOR AND SHE SAYS IT'S FINE", 'grandma'],
    ["HE ATE THE MALL SUSHI. HE'S LYING DOWN NOW", 'the sushi guy']] },
  { id: 'badpark', name: 'CAR WHERE IT SHOULDN\'T BE', half: 1, need: ['tow'], lines: [
    ['MY SEDAN IS ON TOP OF ANOTHER SEDAN', 'both sedans'],
    ["THE GPS SAID TURN LEFT. I'M IN A FOUNTAIN", 'the car in the fountain'],
    ['THERE IS A MINIVAN IN THE SHOE STORE', 'the minivan']] },
  { id: 'runaway', name: 'RUNAWAY CARTS', half: 1, need: ['tow', 'police'], lines: [
    ["FIFTY OF THEM, ROLLING DOWNHILL, NO DRIVER", 'the carts'],
    ['THE LONG METAL SNAKE GOT LOOSE. IT HAS WHEELS', 'the cart snake'],
    ['A TEENAGER IS RIDING THIRTY OF THEM AT ONCE', 'the cart teenager']] },
  { id: 'bite', name: 'ANIMAL BITE', half: 1, need: ['medic', 'critter'], lines: [
    ["I PETTED IT. IT WAS NOT A DOG. I'M BLEEDING", 'whatever that was'],
    ['THE POSSUM HAS MY THUMB AND I HAVE THE POSSUM', 'the possum'],
    ['IT CHEWED MY ANKLE AND IT\'S CHEWING STILL', 'the ankle biter']] },
  { id: 'leak', name: 'GUSHING WATER', half: 1, need: ['fire', 'tow'], lines: [
    ["I BACKED INTO THE HYDRANT. WE'RE FLOATING", 'the floating car'],
    ['MY HATCHBACK IS FULL OF WATER. SO ARE MY SHOES', 'the hatchback'],
    ["IT'S SPRAYING UP THROUGH MY SUNROOF", 'the sunroof geyser']] },
  { id: 'noise', name: 'WEIRD NOISE', half: 1, need: ['critter', 'police'], lines: [
    ["SOMETHING'S SCRATCHING AND IT KNOWS MY NAME", 'the scratching'],
    ['THE VENT IS BREATHING. VENTS DO NOT DO THAT', 'the vent'],
    ["I HEARD A THUMP. THEN A SMALLER THUMP. THEN ME", 'the smaller thump']] },
  { id: 'lost', name: 'LOST PERSON', half: 1, need: ['police'], lines: [
    ["I CAN'T FIND MY HUSBAND. HE'S WEARING BEIGE", 'the husband in beige'],
    ['THERE IS A KID HERE. HE SAYS HE\'S THE MANAGER', 'the small manager'],
    ["WE CAME WITH SIX GRANDPAS. WE HAVE FIVE", 'the sixth grandpa']] },
];

export const FILLER = [
  'HELLO? IS THIS THE PIZZA NUMBER?',
  "DON'T TELL MY MOM I CALLED",
  'MY PHONE IS ON TWO PERCENT',
  "I'M NOT MAD, I'M JUST LOUD",
  'MY EX WAS RIGHT ABOUT THIS PARKING LOT',
  'CAN YOU HOLD? I HAVE ANOTHER CALL',
  'I ONLY CAME HERE FOR BATTERIES',
  'IS THIS CALL FREE?',
  "I'D LIKE TO STAY ANONYMOUS. IT'S GREG",
  'OH NO. OH NO NO NO. OH, OKAY. OH NO',
  'PLEASE HURRY, MY SHOW IS ON AT NINE',
  'I WANT THIS ON THE RECORD: NOT MY FAULT',
  "YOU SOUND NICE. ARE YOU DOING OKAY?",
  'I ALREADY POSTED ABOUT IT',
  'MY HOROSCOPE SAID STAY HOME',
  'THE SECURITY GUARD IS FILMING IT',
];

// Only on later nights: true, but not where the caller is.
export const DECOY = n => `I CAN SEE ${n} WAY OVER THERE`;

export const WRONG = {
  police: n => `Police arrested ${n}.`,
  fire: n => `Firefighters hosed down ${n}.`,
  medic: n => `Medics put ${n} on a stretcher.`,
  tow: n => `The tow truck towed ${n}.`,
  critter: n => `Animal control put ${n} in a crate.`,
};

export const NOTES = ['HURRY', 'HUH?', 'YOURS!', 'SORRY'];

export const KEYS = [
  { id: 'k0', svc: 'police', half: 0 }, { id: 'k1', svc: 'police', half: 0 },
  { id: 'k2', svc: 'fire', half: 0 }, { id: 'k3', svc: 'fire', half: 0 },
  { id: 'k4', svc: 'medic', half: 1 }, { id: 'k5', svc: 'medic', half: 1 },
  { id: 'k6', svc: 'tow', half: 1 }, { id: 'k7', svc: 'critter', half: 1 },
];
// Only on the belt once the team has picked the box of spare keys.
export const SPARES = [{ id: 'k8', svc: 'tow', half: 1 }, { id: 'k9', svc: 'critter', half: 1 }];
export const ALL_KEYS = [...KEYS, ...SPARES];

// Greg has no emergency. Greg has never had an emergency.
export const GREG = { id: 'greg', need: [], lines: [['', 'greg']], talk: [
  "HI. IT'S GREG", "NOTHING'S WRONG. HOW ARE YOU THOUGH?", 'I MADE SOUP. IT IS MOSTLY CARROT', 'WHAT DO YOU THINK THE MOON WEIGHS?',
  'I LEARNED A NEW WORD. IT IS GUSSET', 'DO YOU HAVE A FAVORITE SPOON? I HAVE TWO', 'REMEMBER ME? FROM YESTERDAY?', "IT'S QUIET AT MY PLACE. IS IT QUIET THERE?",
  'I COUNTED MY STAIRS. FOURTEEN', 'SORRY, WRONG NUMBER. WAIT. NO. RIGHT NUMBER'] };

// Between nights City Hall pays for one thing. Every one of them has a catch.
export const DEALS = [
  { id: 'decaf', name: 'CHEAP COFFEE', good: 'One more mug on the belt.', bad: 'A spill takes off every stamp.' },
  { id: 'grease', name: 'A TUB OF GREASE', good: 'The belt never jams.', bad: 'It runs a lot faster.' },
  { id: 'thick', name: 'THICKER CARDS', good: 'Fuses last 15 seconds longer.', bad: 'Once lit, they burn twice as fast.' },
  { id: 'party', name: 'A NEW PHONE COMPANY', good: 'Callers say everything at once.', bad: 'Greg got the new number.' },
  { id: 'coon', name: 'HIRE THE RACCOON', good: 'It swallows fires on the belt.', bad: 'It never leaves. It eats keys too.' },
  { id: 'spare', name: 'A BOX OF SPARE KEYS', good: 'One more tow key, one more critter key.', bad: 'Every truck takes longer to come back.' },
];
// One ink per player, also told apart by name everywhere it is used.
export const INKS = ['#c21f5b', '#0d6e8c', '#3f7d1f', '#6a3fb0', '#8a4b12', '#1c1c2e'];
export const MAX_PLAYERS = 6;
export const MAX_BURNED = 5;
