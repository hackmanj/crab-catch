# Crab Catch

A small family-friendly browser game for the El Dorado Hills Rotary crab feed fundraiser. Players slide a crab pot, catch falling crabs and tri-tip, and let old boots and seaweed fall past. One round lasts as long as the song.

The game is plain HTML, CSS, and JavaScript. There is no build step and no external libraries. GitHub Pages serves this repository from the `main` branch at the site root:

https://hackmanj.github.io/crab-catch/

## Play

- **Tap to Start** begins the round. Music starts on that tap when `assets/song.mp3` is present.
- Move with the left and right arrow keys, A and D, the mouse, or a finger.
- Crabs and tri-tip add points. An old boot subtracts points. Seaweed costs a life (three to start). The score never drops below zero, and the round keeps going until time is up.
- Your best score and the mute choice stay on this device in local storage.
- **Mute** turns the music and the little catch sounds off. Press M to toggle it too.
- **Get Tickets** opens the ticket page in a new tab.
- When the game is embedded in another page, **Open full screen** opens it in its own tab.
- Leaving the tab pauses the round. Coming back continues it.

## Edit the game

Open `game.js` and edit the `SETTINGS` block at the top. Save, commit, and refresh. You can change:

- Title, event name, date, footer, instructions, and button labels
- The ticket link (`ticketUrl`)
- Colors (drawings, buttons, and the page background)
- The song path and the round length used when no song is present (`defaultRoundSeconds`)
- Falling speed (`startingSpeed`), how much it speeds up (`speedRamp`), keyboard pot speed, lives, and points for each item

The words in the `<title>` and meta description at the top of `index.html` are what a browser shows before the script runs. `SETTINGS.title` updates the tab title after load. Keep those two titles in step if you rename the game.

`speedRamp` is the fall speed at the end of the round divided by `startingSpeed`. `2` means twice as fast at the end. Speeds are pixels on the game's 480×640 field.

Seaweed removes one life first. After the last life, it uses `points.seaweed` instead. Boots only use `points.boot`. Positive points add; negative points subtract.

## The song

The song is in place at `assets/song.mp3` ("Seas the Day", about 92 seconds). Its public URL is:

https://hackmanj.github.io/crab-catch/assets/song.mp3

The round lasts as long as that file. Music starts when a player taps **Tap to Start** or **Play Again**, and it stops when the round ends. To replace the track, put a new mp3 at the same path and commit it to `main`. No other change is required. If that file is removed, the game runs quietly for 75 seconds (or whatever `defaultRoundSeconds` is set to).

## Files

- `index.html` — page, canvas, buttons, and styles
- `game.js` — settings and the game
- `sw.js` — lets the page notice a missing song without a browser error. Leave it in place.
- `assets/song.mp3` — the round's music ("Seas the Day")
- `.nojekyll` — tells GitHub Pages not to run Jekyll

## Publish

GitHub Pages serves the `main` branch from `/`. Push to `main` and the site updates after Pages rebuilds. No build command.
