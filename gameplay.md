# Gameplay — Big Blood

## Owner-approved direction (27 Dec 2026)

A first-person social sandbox in a lightweight original 3D open world. The playable upright Chihuahua avatars are roughly half the height of an adult human. Human-scale objects and vehicles make their small stature a source of playful, physical cooperation, not just a visual detail.

Players are free to explore and hang out without compulsory missions or a campaign ending. The active [DEMO.md](DEMO.md) walking-only milestone takes precedence; the following mechanics are planned for later, after stable mobile rendering and multiplayer presence.

## Signature interaction: shared vehicle controls

The first cooperative vehicle prototype is a human-scale manual-transmission car. A Chihuahua cannot comfortably reach both the dashboard and the pedals at once. Two players can occupy the same car and divide driving responsibilities.

- Upper position: first-person view of the road, controls the steering wheel and gear lever.
- Lower position: first-person view of the footwell, controls acceleration, brake and clutch.
- Use contextual interaction with individual visible controls, desktop cursor/mouse and equivalent touch controls on mobile. No third-person driving camera required.
- Solo driving remains possible and intentionally awkward: Up/Down (or equivalent touch controls) switch between upper and lower positions. The solo driver must alternate between steering/shifting and the pedals, with a restricted road view while down. The controls must be responsive enough for skilled solo play, rather than a hard two-person lock.
- Two players should be able to communicate, coordinate a gear change, stop and start, turn and recover from mistakes. The vehicle's shared state is authoritative; each participant owns only their assigned controls. Design sensible neutral/release behavior when switching positions, exiting or disconnecting. No stuck throttle or duplicate control authority.
- Make the humor emerge naturally from physical constraints and teamwork. Use forgiving arcade physics, not detailed mechanical simulation. Exact handling, gear ratios, collision consequences and mobile input layout are prototype decisions.

First acceptance test after multiplayer: two independent clients can enter one vehicle, each operate their assigned controls, drive a short route and stop. A single client can complete the same route by switching positions. Verify reconnect, ownership transfer, mobile input and acceptable performance. The Director decides implementation assignments after the first walking and multiplayer gates.

The same **small characters, oversized objects, divided responsibilities** principle can later be explored in boats and aircraft, without requiring identical control schemes.

## Cooperative stacking: Chihuahua shoulder tower

Owner likes this concept for later interaction prototypes. Small avatars can cooperatively reach high objects without relying on fixed puzzle scripts.

- The lower player deliberately crouches (proposed Ctrl or mobile crouch toggle). A nearby player looks at their shoulders and presses contextual Interact (proposed E or touch equivalent) to climb aboard. Crouching makes the rider offer intentional; no forced mounting.
- The lower player can stand and walk; the rider's first-person view follows their perch while allowing independent look, handheld item use and interaction with high switches, ledges or objects. The rider can dismount at any time (proposed Space or mobile Dismount). The carrier can also end the arrangement safely.
- Prototype a maximum of three participants in a stack. Greater height should have a readable movement/balance penalty; validate whether the third level adds fun before committing to it. Do not require complex ragdoll simulation. Use simple character attachment points, collision/clearance checks and an authoritative parent-child relationship; prohibit attachment cycles, conflicting mounts and duplicate occupancy.
- Acceptance: two independent clients can crouch, mount, stand, move, reach a high prop and dismount, including on mobile. Check overhead collision, disconnect cleanup, and stable first-person camera. Three-player stacking is a follow-on test.

Other playful collaboration candidates (not yet committed): paired paddling in a canoe, carrying oversized furniture together, operating a crane with divided roles, and group-assisted glider launches. Evaluate them after the basic shared interactions work.

## Mountain traversal and cooperative climbing

Owner wants mountain climbing as a future exploration mechanic, especially in the alpine highlands. It supports free roaming and cooperative discovery rather than a mandatory survival campaign.

- Provide climbable ledges and rock faces, indicated by readable geometry. Proposed first-person interaction: aim at a reachable grip, hold Grab, move up or sideways, release to detach; support equivalent touch controls.
- Prototype a climbing-only stamina resource replenished on stable ground or resting ledges. Ordinary running should remain unrestricted by stamina (proposed).
- Support reaching down to pull a nearby teammate up onto a ledge and securing a rope at approved world anchor points so friends can climb. Keep each interaction consensual and use clear reach/authority rules.
- Design multiple paths to scenic peaks: approachable solo routes and optional harder routes that reward coordination. Use the same climb system for smaller obstacles elsewhere in the world. No survival hunger/damage loop required.
- Proposed baseline traversal candidates: walk, run, jump, crouch, ledge climb; later evaluate downhill sliding, swimming and diving. Walking remains the first playable gate.
- Prototype acceptance: climb a short rock face, rest and descend safely; test camera/controls on desktop and older Android, then two clients helping each other on a ledge or rope without desync. The Director decides timing and ownership. No copied maps, assets, distinctive puzzles or exact mechanics from other games.

## Other gameplay concepts to explore (not first-playable scope)

These are design candidates from the owner's discussion, not approved implementation tasks or a promise to ship all of them:

- Pick up, hold, carry, drop and throw physical objects.
- Useful handheld items: walkie-talkie, flashlight, rope, binoculars; additional playful candidates include megaphone, camera, umbrella, balloons, frisbee and portable radio.
- Original whimsical vehicles: vintage scooter, old-fashioned propeller plane, angular electric pickup and small boats. No licensed branding or copied commercial models.
- Social buildings and spaces: karaoke, an outdoor stage for live group conversations, camping and arcade-style activities. Music and sounds must be original or appropriately licensed; no mandatory external music service or imported protected tracks.
- Optional later mini-games: platforming/parkour, kart racing, first-person arena shooter and survival/battle-royale-style competitions in isolated areas/instances. These are separate future decisions and must not turn the initial social exploration prototype into a combat game.

## Deferred creative sandbox and economy (discussion backlog)

Not part of the current demo. The owner is interested in a future personal-plot system: each player can have land, build a home and host friends. Consider creative Build Mode with original modular prefabs, immediate placement/rotation/scale/color, optional snapping, undo/redo and invited collaborators. No resource gathering, crafting recipes or construction timers. Budget objects per plot and stream only nearby plots; save validated object IDs and transforms instead of duplicating meshes.

Future player-run venues may host optional mini-games and charge in-game entry fees, with a possible separate license/rental mechanism for the host. This is a design discussion, not approved monetization, real-money, blockchain, wagers or token implementation. Keep core exploration and free activities accessible. Ownership, persistence, currency and licensing are separate later decisions.

Potential authoring workflow: first create original modular assets and an engine-supported scene/plot format. Then explore an MCP interface for internal World Design agents to inspect, place and modify objects, preview screenshots, validate collisions and measure scene budgets; later evaluate a constrained player-facing MCP using the same Build Mode operations, scoped authorization, quotas, undo/preview and explicit publication. No unrestricted server code, arbitrary asset uploads, other users' plots or economy access. No MCP development in the walking-only demo.

Additional proposed traversal: solo tree climbing using the same climb system as marked rock surfaces, with selected trunks and thick branches providing safe footholds, treetop views and optional treehouses.

## Sequencing and ownership

1. First-person walking, terrain, biome streaming and mobile performance (existing first-playable gates).
2. Small-room shared movement, proximity communication and resilient connectivity.
3. Prototype shared physical object interactions, shoulder stacking, mountain traversal and one cooperative car in independently tested slices; test the fun of each before expanding content.
4. Evaluate additional items, vehicles, social spaces and mini-games individually with the owner.

Simulation/Gameplay is the proposed lead for object and vehicle interactions; Models supplies appropriately scaled original meshes, Interface handles first-person controls and mobile reachability, Network synchronizes shared state, and Testing validates two-client and solo scenarios. Director owns assignment and approval. No implementation authorized by this document alone, and no blockchain or economic scope added.

See [VISION.md](VISION.md), [characters.md](characters.md), [world.md](world.md), [docs/milestones.md](docs/milestones.md) and [docs/browser-architecture.md](docs/browser-architecture.md).
