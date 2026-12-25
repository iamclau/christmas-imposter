# Christmas Imposter

A family word game for 3 to 16 players, each on their own phone. No accounts.

Play: https://iamclau.github.io/christmas-imposter/

![Lobby](docs/lobby.png)

## How to play

1. One person taps Host. Everyone else scans the QR code or types the room code.
2. Everyone sees the category. Everyone except the imposter sees the secret answer.
3. Players take turns giving a one-word clue, talk, then vote.

| Role | Chips |
| --- | --- |
| Regular player | 1 for each imposter they vote for |
| Imposter | 1 for each regular player who doesn't vote for them |
| Jester | 1 for each vote they get |

## Files

| File | What it is |
| --- | --- |
| `index.html` | The game |
| `words.js` | 500 categories |
| `custom.txt` | Extra categories. One per line: `Category: answer\|answer\|answer` |
| `net.js` | Shared rooms |
| `vendor/` | [MQTT.js](https://github.com/mqttjs/MQTT.js) and [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), both MIT |

## How rooms work

There is no server. Phones pass encrypted messages through free public MQTT relays (EMQX, HiveMQ, Coreflux and Mosquitto). Role cards and votes are encrypted separately for the one device that should read them. Messages expire after a day.

Limits: the relays are free public services with no uptime guarantee. The host's phone deals the cards and counts the votes, so someone technical could read the answers from that phone.

## How I built it

I designed the game and its rules. Claude wrote most of the code.

## Author

Ian McLauchlan. MIT license.
