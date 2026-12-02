---
status: approved
---

# Design brief: PourPath

## The one spatial moment
I am in the second pour of a pour-over brew, kettle tilted, watching the coffee bed. Over the dripper I see a thin glowing spiral ring on the surface of the coffee, sized to the real dripper, with a small bright dot travelling along it at the pace I should pour. Below the dripper a slim arc shows the time left in this step, and a small readout above the rim shows the target weight and the weight I am at. Nothing else is in my view.

## Why it belongs on glasses
- Uses: draws in the world (at real size on top of the dripper), leaves my body free (hands busy and wet), and my eyes stay on the water.
- Why it's better than the phone or laptop version: with a phone I have to look away from the pour to see the timer and target weights, with wet hands. Here the pour guide, timer and weight sit right over the dripper.

## Product or overlay
- Type: overlay. It responds to something real (the dripper, the scale and the kettle), plus a built-in recipe coach.
- What the real version would sense: where the real dripper is, the weight on the real scale, and the pour.
- Stand-in for the preview:
  - Dripper: the Lens places a virtual ceramic dripper at real size (about 12 cm across at the top) on a virtual scale on a virtual counter in front of the user. The ring is anchored to the top of that dripper.
  - Weight and pouring: a pinch-and-hold on a virtual kettle stands in for pouring (see Hands and input). The weight number, pace dot and ring colors then react for real.
  - "Show me" button: the virtual kettle pours by itself at the ideal pace with a small natural wobble, so a clean brew can run for the video and the tests.
  - Keep all stand-ins obvious in the scene.

## Where things live
- Where the user is looking during the main task: down at the dripper on the counter, about 60 cm in front of the user and a little below eye level.
- Counter, scale and dripper: the counter is about 60 cm in front of the user. The virtual dripper (about 12 cm across at the top) sits on the virtual scale on the counter.
- Ring: lies flat on the top of the dripper, 12 cm across, a thin 4 mm line so the coffee shows through underneath. The pace dot travels along it.
- Weight readout: floats just above the dripper rim, about 12 cm above the counter. Current grams large, target grams small. Text about 2.5 cm tall.
- Time arc: a flat half circle about 8 cm wide on the counter in front of the scale, on the side closest to the user, centered under the dripper.
- Virtual kettle: real kettle size, about 20 cm tall, standing about 15 cm to the right of the scale. It is the pinch target. It may sit near the right edge of view.
- Start button and Demo speed button and Show me button: small, next to the kettle (Start first, Demo speed and Show me beside it).
- Whole scene stays within about 35 cm across, inside the narrow view straight ahead and down. Nothing is behind the user or stuck to the face.

## Hands and input
- Start: pinch the Start button.
- Pour (stand-in): pinch-and-hold the virtual kettle. While held, the flow ramps from 0 to 8 g/s over 2 seconds (like tilting the kettle further). On release the flow drops to 0 at once. The user controls the pace by holding and letting go.
- Demo speed: button that multiplies both the clock and the pour rate by 3. The readout still shows real grams.
- Show me: button that makes the virtual kettle pour by itself at the ideal pace with a small natural wobble.
- Targets are big and highlight when aimed at.
- Voice: none. Every action is a button or pinch.

## When things show
- At start: only the virtual scene, the Start button, Demo speed and Show me are visible.
- Readout: after Start, stays visible the whole brew.
- Ring and pace dot: appear only in the pour phases and dim during rests and the drawdown.
- Time arc: shows the time left in the current phase.
- Slow-down cue: a short amber pulse on the ring plus the word "Slow", shown when the user pours too fast for about 1 second. Fades by itself after 2 seconds.
- Behind cue: the ring pulses softly.
- Ring is warm white when the user is on pace.
- End: the ring settles and a small "Done" with total time and final grams stays for a few seconds (default: about 4 seconds), then recedes.
- If something needs attention out of view: none. Everything is in view.

### Recipe: 20 g coffee, 300 g water, five phases
| Phase | Time | Target |
|---|---|---|
| Bloom | 0:00 to 0:10, rest until 0:40 | 60 g |
| Pour 1 | 0:40 to 1:10 | 150 g |
| Pour 2 | 1:10 to 1:40 | 230 g |
| Pour 3 | 1:40 to 2:10 | 300 g |
| Drawdown | until 3:00, then the Lens says done | none |

### Pace rules
- The target curve rises in a straight line during each pour phase and stays flat during rests.
- Too fast: more than 5 g above the curve for over 1 second. The ring turns amber and shows "Slow". Pouring during a rest counts as too fast.
- Behind: more than 8 g below the curve during a pour phase for over 1.5 seconds. The ring pulses softly.
- Otherwise: warm white.
- Weights and clock under Demo speed: clock and pour rate both x3, readout still shows real grams. A full brew then takes about one minute.

## Done criteria
Each one can be checked in Lens Studio's preview.
1. Pinching Start shows the readout, the ring and the dot in Bloom, and the arc counts down 10 seconds.
2. Holding the pinch on the kettle makes the grams rise, and releasing stops them, with the readout matching.
3. Show me runs a full brew and the ring stays warm white through all four pour phases (Bloom and the three pours).
4. Holding the pinch nonstop at the start of Pour 1 turns the ring amber with "Slow" within about 4 seconds (see Risks and open questions for the math), and holding back for a while during a pour makes the ring pulse.
5. Reaching 300 g by 2:10 and finishing the drawdown at 3:00 shows "Done" with total time and final grams, which then recedes. With Demo speed the whole brew takes about one minute.

## Out of scope
- Recognizing a real dripper, a real scale or a real kettle.
- Reading a real scale's weight or the real pour.
- Other recipes, saving or remembering brews, voice control, and sharing with another person.
- Recording, identifying or following people.

## Risks and open questions
- Done criterion 4 timing: with the ramp (0 to 8 g/s over 2 seconds) and a Pour 1 curve of 3 g/s, holding the pinch nonstop from the start of Pour 1 puts the weight 5 g above the curve at about 2.6 seconds, and the 1 second hold adds one more, so amber and "Slow" show at about 3.6 seconds, written as "about 4 seconds". If you want a different timing, change the 5 g margin, the 1 second hold or the ramp time.
- Holding back: in Pour 1 with no pouring, the weight falls 8 g behind the curve at about 2.7 seconds, and the soft pulse starts after the 1.5 second hold, at about 4.2 seconds.
- (default) If the weight is not at the phase target when a phase ends, the clock and the target curve keep going and the Lens does not pause. Final grams are shown in Done even if short of 300 g.
- (default) Reaching the drawdown below 300 g or above 300 g does not block Done at 3:00.
- Feel unproven: real pour pace, comfort while pouring, and readability of the 4 mm ring over real coffee.
- The glasses cannot track a real kettle spout, so the time arc sits on the counter, not at the spout.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
