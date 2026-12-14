# Whose 911?

A co-op 911 dispatch game for 1 to 6 people, in any browser. One conveyor belt runs through everybody's screen. No voice chat needed: the incident card is how you talk.

## Play

**https://cyli310.github.io/next-desk/** Open a room, send the link. The first visit starts a short practice shift by itself, and PRACTICE on the menu brings it back.

There is no game server behind that page. The browser of whoever opens the room runs it, and friends connect to it directly:

- The room lasts as long as that person keeps the page open. On a phone, keep the screen on. A computer is the safer choice.
- Browsers that connect directly can see each other's IP address, as in most peer-to-peer games. Play with people you know.
- Some mobile carriers, offices, schools and VPNs block direct connections. Try another network, or run the server below. A TURN server of your own can be added at the top of `public/net.js`.
- The free [PeerJS](https://peerjs.com) broker introduces the browsers to each other. The game itself does not pass through it.

Whoever opens the room picks the rules:

| | |
|---|---|
| ALL TOGETHER | One team, one night at a time, a little harder each night. |
| ENDLESS NIGHT | One team, until too many cards burn. |
| EVERYONE FOR THEMSELVES | Points for every truck you send. A burning card costs whoever touched it last. 2 or more players. |
| TEAM AGAINST TEAM | Two halves of the room on the same belt. 4 or more players. |

EASY has few calls and no accidents. NORMAL starts quiet and adds one kind of trouble at a time. HARD has everything from the first night. MORE RULES sets the length, how many cards may burn, and twists such as LIGHTS OUT or FAST BELT.

## iPhone and Android apps

`ios/` and `android/` wrap the same game with [Capacitor](https://capacitorjs.com). App players and browser players share rooms. The apps add the phone's share sheet, keep the screen awake, and on Android make the back gesture ask twice during a room.

```bash
npm install
npm run apps              # copies the current game into both apps
open ios/App/App.xcodeproj  # scheme "Whose 911", then press Run
npx cap open android      # then press Run in Android Studio
```

The Xcode project copies the current game in on every build. For Android, run `npm run apps` again after a change. Running on a real iPhone needs your Apple ID chosen under Signing & Capabilities in Xcode. Publishing needs an Apple Developer account for the App Store and a Google Play developer account for Play.

## Run it with a server instead

```bash
npm install
npm start
```

Open http://localhost:3911. Rooms then live on the server, nobody has to stay, and no direct connections are needed. For friends elsewhere, put the `Dockerfile` on any host that runs a long-lived container and allows WebSockets. It reads `PORT`. Run one instance only, since rooms live in its memory.

## How it works

- The map, the rulebook and the truck keys sit on different desks. With four or more players they get torn in half.
- A caller says four things. You can write down two. If you pick badly, drop the card on a phone to call back.
- Stamp the place, stamp who goes, clip on matching keys, send. Wrong truck, wrong place: the card comes back.
- A card that runs out of time burns, and lights the ones next to it. Coffee saves it but smears a stamp. Five lost and the night is over, unless the room chose another number.
- Cards waiting for one of your tools glow, and the tool opens by itself once the card is on your desk.
- Drop a card, a key or a coffee on a friend's name to throw it at them. Coffee puts out a burning card and ruins any other.
- When the belt jams, everybody holds it. More hands, faster.
- Greg has no emergency. Hang up on him. Hanging up on anyone else twice costs a card.
- After each night the crew votes on one purchase from City Hall. Each one helps and hurts for the rest of the run.

Keyboard: `1`-`4` pick a line, `Space` answers, `Enter` passes the card on, `S` sends, `H` hangs up, hold `B` to pull a jammed belt, `M` mutes.

## Code

Movement is drawn from what changed between two snapshots, so it never delays the rules or a tap. Devices set to reduce motion get a calm version.

| | |
|---|---|
| `shared/content.js` | Callers, places, problems, trucks. Add lines here. |
| `shared/sim.js` | All the rules. No network, no graphics. |
| `shared/practice.js` | The practice shift with Dot: steps, what she says, what she accepts. |
| `shared/room.js` | One room: seats, reconnecting, the clock. Used by the server and by the room owner's browser. |
| `public/net.js` | Reaching a room, through the server or browser to browser. |
| `server.js` | WebSockets and static files. |
| `public/ink.js`, `art.js` | The stamp look, the alphabet, the pictures. |
| `public/view.js`, `main.js` | Layout and drawing; input, menus, network. |

```bash
npm test                  # rules, server, practice shift, and drawing thousands of screens
npm run test:p2p          # browser to browser, needs Chrome
node test/balance.js 3.5 slip=.15 level=normal  # how slow, sloppy players get on, night by night
BOTS=2 npm start          # fill rooms with simulated players
```
