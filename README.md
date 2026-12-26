<img src="icons/icon.svg" width="64" height="64" alt="">

# Row Games

Two games for two friends in neighbouring plane seats. No internet, accounts or server.

**[Play Row Games](https://byasb.github.io/row-games/)**

Both phones type the same code (a flight number works well). Each phone uses it to build the same
rounds by itself, so the phones never need to connect. Each shows half of a picture: if the halves
line up, the phones are in sync.

- **Same or Not:** each player sees a word. Give two one-word clues each, then guess whether your words are the same.
- **Number Race:** the same 6×6 number puzzle on both phones. First to finish wins.

Both games also work by passing one phone.

## Before a flight

1. Both open the site online and add it to the home screen.
2. Open it from the new icon while still online. Wait for "Ready for takeoff".

## Working on it

Plain HTML, CSS and JavaScript, with no build step or dependencies.

```sh
npm start        # http://localhost:8080
npm test
npm run stamp    # after changing any file, so phones pick up the new version
```

GitHub Pages publishes the `main` branch, so pushing to it updates the live site. Phones download a new
version in the background and switch to it the next time the app is opened.

The B612 typeface is under the SIL Open Font License, in `fonts/OFL.txt`.
