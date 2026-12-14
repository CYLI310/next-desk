// Everything callers say, and everything that can go wrong. A caller's place line always names the place and the
// problem line always uses the rulebook's own words, so a card can be read once and understood. Shared by server and client.

export const SERVICES = ['police', 'fire', 'medic', 'tow', 'critter'];
export const SERVICE_NAME = { police: 'POLICE', fire: 'FIRE', medic: 'MEDIC', tow: 'TOW', critter: 'CRITTER' };

// half: which map a landmark is on when the map is torn in two (5+ players).
export const PLACES = [
  { id: 'shrimp', name: 'GIANT SHRIMP', half: 0, near: 'THE GIANT SHRIMP', lines: [
    "I'M UNDER THE GIANT SHRIMP", "WE'RE AT THE BIG SHRIMP SIGN", "I'M BELOW THE SHRIMP ON THE ROOF", "I CAN TOUCH THE GIANT SHRIMP'S TAIL"] },
  { id: 'wash', name: 'CAR WASH', half: 0, near: 'THE CAR WASH', lines: [
    "I'M INSIDE THE CAR WASH", "WE'RE AT THE CAR WASH, BY THE BRUSHES", "I'M AT THE CAR WASH, COVERED IN SOAP", "WE'RE AT THE EXIT OF THE CAR WASH"] },
  { id: 'carts', name: 'CART RETURN', half: 0, near: 'THE CART RETURN', lines: [
    "I'M AT THE CART RETURN", "I'M STANDING IN THE CART RETURN", "WE'RE RIGHT BY THE CART RETURN", "COME TO THE CART RETURN"] },
  { id: 'tower', name: 'WATER TOWER', half: 0, near: 'THE WATER TOWER', lines: [
    "I'M UNDER THE WATER TOWER", "THE WATER TOWER. THE ONE WITH THE FACE", "I'M BY THE WATER TOWER LADDER", "WE'RE AT THE WATER TOWER. IT DRIPS"] },
  { id: 'horse', name: 'COIN HORSE', half: 1, near: 'THE COIN HORSE', lines: [
    "I'M NEXT TO THE COIN HORSE", "I'M SITTING ON THE COIN HORSE", "WE'RE AT THE COIN HORSE, BY THE ENTRANCE", "BY THE COIN HORSE. IT WON'T STOP ROCKING"] },
  { id: 'gorilla', name: 'INFLATABLE GORILLA', half: 1, near: 'THE GORILLA', lines: [
    "I'M UNDER THE INFLATABLE GORILLA", "BY THE BIG GORILLA. HE'S LOSING AIR", "AT THE GORILLA BY THE MATTRESS STORE", "THE INFLATABLE GORILLA IS WAVING AT ME"] },
  { id: 'bus', name: 'BUS STOP', half: 1, near: 'THE BUS STOP', lines: [
    "I'M AT THE BUS STOP", "I'M ON THE BENCH AT THE BUS STOP", "WE'RE STILL WAITING AT THE BUS STOP", "AT THE BUS STOP. THE BUS NEVER CAME"] },
  { id: 'bins', name: 'DUMPSTERS', half: 1, near: 'THE DUMPSTERS', lines: [
    "I'M BY THE DUMPSTERS", "BEHIND THE STORES, AT THE DUMPSTERS", "I'M AT THE DUMPSTERS. IT SMELLS", "WE'RE OUT BACK BY THE DUMPSTERS"] },
];

// lines: [what the caller says, how the radio refers to it later]
export const TROUBLES = [
  { id: 'stuck', name: 'SOMEONE STUCK', half: 0, need: ['fire'], lines: [
    ["MY COUSIN IS STUCK IN THE CLAW MACHINE", "the cousin in the claw machine"], ["MY HEAD IS STUCK IN THE RAILING", "the man in the railing"], ["A GROWN MAN IS STUCK IN THE BABY SWING", "the man in the baby swing"]] },
  { id: 'blaze', name: 'SOMETHING ON FIRE', half: 0, need: ['fire'], lines: [
    ["THE PRETZEL STAND IS ON FIRE", "the pretzel stand"], ["WE GRILLED IN THE TRUNK. NOW IT IS ON FIRE", "the trunk barbecue"], ["MY VAPE IS ON FIRE", "the vape"]] },
  { id: 'goose', name: 'ANGRY GOOSE', half: 0, need: ['critter'], lines: [
    ["A GOOSE IS CHASING ME", "the goose"], ["A GOOSE HAS MY WALLET AND WANTS MORE", "the goose with the wallet"], ["AN ANGRY GOOSE WON'T LET ME LEAVE", "the goose"]] },
  { id: 'fight', name: 'FIST FIGHT', half: 0, need: ['police', 'medic'], lines: [
    ["TWO DADS ARE FIGHTING OVER A PARKING SPOT", "the two dads"], ["THE MASCOTS ARE HAVING A FIST FIGHT", "the mascots"], ["A FIGHT! SHE HAS A FROZEN TURKEY", "the turkey lady"]] },
  { id: 'theft', name: 'STOLEN THING', half: 0, need: ['police'], lines: [
    ["SOMEBODY STOLE MY CAR DOOR", "the man with the door"], ["SOMEBODY STOLE THE AIR FROM MY TIRES", "the air thief"], ["A MAN STOLE NINE ROAST CHICKENS", "the chicken man"]] },
  { id: 'faint', name: 'PASSED OUT', half: 0, need: ['medic'], lines: [
    ["HE SAW THE RECEIPT AND PASSED OUT", "the man with the receipt"], ["GRANDMA PASSED OUT. SHE SAYS SHE IS FINE", "grandma"], ["HE ATE THE MALL SUSHI AND PASSED OUT", "the sushi guy"]] },
  { id: 'badpark', name: 'CAR IN A BAD SPOT', half: 1, need: ['tow'], lines: [
    ["MY CAR IS ON TOP OF ANOTHER CAR", "both cars"], ["MY CAR IS IN THE FOUNTAIN", "the car in the fountain"], ["THERE IS A CAR IN THE SHOE STORE", "the car in the shoe store"]] },
  { id: 'runaway', name: 'RUNAWAY CARTS', half: 1, need: ['tow', 'police'], lines: [
    ["FIFTY CARTS ARE ROLLING DOWN THE HILL", "the carts"], ["RUNAWAY CARTS! THE WHOLE ROW GOT LOOSE", "the loose carts"], ["A TEENAGER IS RIDING THIRTY RUNAWAY CARTS", "the cart teenager"]] },
  { id: 'bite', name: 'ANIMAL BITE', half: 1, need: ['medic', 'critter'], lines: [
    ["AN ANIMAL BIT ME. IT WAS NOT A DOG", "whatever that was"], ["A POSSUM BIT MY THUMB", "the possum"], ["SOMETHING BIT MY ANKLE AND WON'T LET GO", "the ankle biter"]] },
  { id: 'leak', name: 'GUSHING WATER', half: 1, need: ['fire', 'tow'], lines: [
    ["I HIT THE HYDRANT. WATER IS GUSHING OUT", "the hydrant"], ["WATER IS GUSHING INTO MY CAR", "the flooded car"], ["WATER IS GUSHING THROUGH MY SUNROOF", "the sunroof geyser"]] },
  { id: 'noise', name: 'WEIRD NOISE', half: 1, need: ['critter', 'police'], lines: [
    ["THERE'S A WEIRD NOISE UNDER MY CAR", "the noise under the car"], ["THE VENT IS MAKING A WEIRD NOISE", "the vent"], ["I HEAR A WEIRD NOISE. IT KNOWS MY NAME", "the noise"]] },
  { id: 'lost', name: 'LOST PERSON', half: 1, need: ['police'], lines: [
    ["I LOST MY HUSBAND. HE'S WEARING BEIGE", "the husband in beige"], ["THERE'S A LOST KID. HE SAYS HE'S THE MANAGER", "the small manager"], ["WE LOST A GRANDPA. WE CAME WITH SIX", "the sixth grandpa"]] },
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
  "I'D LIKE TO STAY ANONYMOUS",
  'OH NO. OH NO NO NO. OH, OKAY. OH NO',
  'PLEASE HURRY, MY SHOW IS ON AT NINE',
  'I WANT THIS ON THE RECORD: NOT MY FAULT',
  "YOU SOUND NICE. ARE YOU DOING OKAY?",
  'I ALREADY POSTED ABOUT IT',
  'MY HOROSCOPE SAID STAY HOME',
  'I ALREADY TOLD MY SISTER',
];

// Only on hard, and only on later nights: true, but not where the caller is.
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
export const MAX_BURNED = 5; // unless the room picks another number
export const CREWS = [{ name: 'DAY CREW', fill: '#ffc56e' }, { name: 'NIGHT CREW', fill: '#b9c8f5' }];

// ---- what the room can choose before a night ----
// need: fewest players. versus: points belong to somebody instead of everybody.
export const MODES = [
  { id: 'shift', name: 'ALL TOGETHER', text: 'One team, one night at a time. Each night is a little harder, and City Hall buys you something in between.', need: 1 },
  { id: 'endless', name: 'ENDLESS NIGHT', text: 'One team. It starts slow and speeds up until too many cards burn. How long can you last?', need: 1 },
  { id: 'potato', name: 'EVERYONE FOR THEMSELVES', text: 'You have every tool. Sending a truck gives you points. If a card burns, whoever touched it last loses 75. So throw it at somebody.', need: 2, versus: true },
  { id: 'crews', name: 'TEAM AGAINST TEAM', text: 'Half of you against the other half, on the same belt. Most points wins. You can steal their cards.', need: 4, versus: true },
];
// pace: more is fewer calls. fuse: seconds added to every card. belt: its speed. patience: how long phones ring and fires burn.
// open: how many cards may wait at once, on top of one each, before the phones hold off. calm: more is fewer disasters.
// ahead: how many nights early disasters show up. Numbers come from test/balance.js with slow, sloppy players (3.5 0.15).
export const LEVELS = [
  { id: 'easy', name: 'EASY', text: 'Few calls, long fuses, and nothing goes wrong by itself.', pace: 2, fuse: 60, belt: 0.5, patience: 2, open: 1, calm: 0 },
  { id: 'normal', name: 'NORMAL', text: 'A quiet first night. After that, one new kind of trouble at a time.', pace: 1.45, fuse: 30, belt: 0.6, patience: 1.5, open: 2, calm: 1, ahead: 0 },
  { id: 'hard', name: 'HARD', text: 'Everything at once, from the first night. Callers mention the wrong places too.', pace: 1.05, fuse: 5, belt: 0.85, patience: 1.15, open: 99, calm: 0.65, ahead: 3 },
];
export const LENGTHS = [{ id: 90, name: '1:30' }, { id: 170, name: '2:50' }, { id: 300, name: '5:00' }];
export const LIVES = [{ id: 3, name: '3' }, { id: 5, name: '5' }, { id: 8, name: '8' }];
export const TWISTS = [
  { id: 'dark', name: 'LIGHTS OUT', text: 'You play by flashlight.' },
  { id: 'desks', name: 'TOOLS MOVE', text: 'Everyone swaps tools every 45 seconds.' },
  { id: 'greg', name: 'GREG KEEPS CALLING', text: 'One call in three is Greg. Hang up on him.' },
  { id: 'coons', name: 'MORE RACCOONS', text: 'Chase one off and another turns up.' },
  { id: 'dry', name: 'NO COFFEE', text: 'You cannot put out burning cards.' },
  { id: 'quick', name: 'FAST BELT', text: 'The belt runs almost twice as fast.' },
];
export const RULES = { mode: 'shift', level: 'normal', len: 170, lives: 5, twists: [] };
// Only known choices survive, whatever a browser sends.
export function cleanRules(r, old = RULES) {
  const one = (list, v, was) => list.some(x => x.id === v) ? v : was;
  return { mode: one(MODES, r?.mode, old.mode), level: one(LEVELS, r?.level, old.level), len: one(LENGTHS, r?.len, old.len), lives: one(LIVES, r?.lives, old.lives), twists: Array.isArray(r?.twists) ? TWISTS.map(t => t.id).filter(id => r.twists.includes(id)) : old.twists };
}
