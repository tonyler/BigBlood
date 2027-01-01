# Testing on real phones

**No real Android phone has been measured yet.** Everything so far was checked in desktop Chrome with
software drawing and in phone emulation. That proves behaviour, memory and how much is drawn. It proves
nothing about frame rates, heat or a browser that runs out of memory. Do not write "runs at 30 FPS on
phones" anywhere before the table at the end is filled in.

## Phones worth testing

| Level | Such as | The game should choose |
| --- | --- | --- |
| Low | 3 to 4 GB memory, Mali-G52/G57 or Adreno 610/619 | `pocket` |
| Middle | 6 GB memory, Mali-G68 or Adreno 642/695/710 | `pocket` |
| Strong | 8 GB memory, Adreno 725 and up, Mali-G710 and up | `phone` |

Android 11 or newer, current Chrome, battery saver off, battery above 50 %, phone cool, held sideways.

## Reading the numbers

Connect the phone by cable, open `chrome://inspect` on the computer, choose the page and use its console:

    sunvale.grade       // the level it chose
    sunvale.report()    // median and slow (95 %) time of a frame in ms, calls, triangles, shapes, size
    sunvale.view.pace   // step 1 is as planned, 8 means everything was given up

30 FPS is a median of at most 33 ms; "minimal stutter" means `slow` at most 50 ms. Read `report()` after
standing and walking at each place for 20 seconds: it covers the last 600 frames.

## The round (about 25 minutes)

1. Open https://tonyler.github.io/BigBlood/ fresh. Note the seconds until the title, and whether it
   stands still. Give a name and go in.
2. Places, by console `sunvale.stand(x, z)`: the square `3, 105`; dense jungle `-760, -120`; caves
   `-430, -800`; pyramids `60, 690`. Then fly the plane up to the sky village and look down at the valley.
3. Touch, with both thumbs: walk and look at the same time; run lock; jump while walking; pick up, throw;
   open the backpack; climb a rope; open and close the menu. Nothing may stick after lifting a thumb.
   Drive: steer left, gas and brake right, roll from one to the other, slide up from the gas and let go; never out by mistake.
4. Every mini game once: parkour, race, paintball, dodgeball. Leave each and look around on the square.
5. Switch to another app for a minute and come back; turn the phone upright and back (the page stays on its side); take a call or lock it.
6. Play on until 20 minutes are over. Read `report()` at the start and the end: heat shows here.

**Failed when:** the page reloads by itself, "ran out of graphics memory" appears, a thumb sticks, sound
stays on in the background, or the median is over 33 ms after the first minute at a place.

## Results

| Date | Phone, chip, memory | Chrome | Level | Ready | Square | Jungle | Caves | Sky village | After 20 min | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | | | | | | | | | | |
