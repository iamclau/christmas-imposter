# Christmas Imposter

A family word game for 3 to 16 players, each on their own phone. No accounts.

Play: https://iamclau.github.io/christmas-imposter/

![Lobby](docs/lobby.png)

## How to play

1. One person taps Host and names the game. Everyone else scans the QR code or types the game name.
2. Everyone sees the category. Everyone except the imposter sees the secret answer.
3. Players take turns typing or saying a one-word clue, talk, then vote.

The person with the most votes is out. If there's a tie, a wheel decides. With two imposters, two people go out.

| Role | Wins 1 point if |
| --- | --- |
| Regular player | every imposter is voted out |
| Imposter | they aren't voted out |
| Jester | they are voted out |

Baba rules: a regular player gets 1 point for each imposter they voted for, whoever is voted out.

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
