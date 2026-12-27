# Gameplay — Big Blood

## Owner-approved direction (27 Dec 2026)

A first-person social sandbox in a lightweight original 3D open world. The playable upright Chihuahua avatars are roughly half the height of an adult human. Human-scale objects and vehicles make their small stature a source of playful, physical cooperation, not just a visual detail.

Players are free to explore and hang out without compulsory missions or a campaign ending. The published [Sunvale demo](DEMO.md) is the baseline. Walk, sprint, jump, solid scenery collisions, reactive vegetation, wading, rock/corn pickup, hold, drop, throw, eating and storage already exist. Main also has crouch, contextual paws and game sounds. The owner confirmed on 27 Dec that items, vehicles, puzzles, mini-games and other plans remain in scope for the future; the Director sequences them after stability and shared-presence gates. The demo is not the final gameplay scope.

## Signature interaction: shared vehicle controls

The first cooperative vehicle prototype is a human-scale manual-transmission car. A Chihuahua cannot comfortably reach both the dashboard and the pedals at once. Two players can occupy the same car and divide driving responsibilities.

- Upper position: first-person view of the road, controls the steering wheel and gear lever.
- Lower position: first-person view of the footwell, controls acceleration, brake and clutch.
- Use contextual interaction with individual visible controls, desktop cursor/mouse and equivalent touch controls on mobile. No third-person driving camera required.
- Solo driving remains possible and intentionally awkward: Up/Down (or equivalent touch controls) switch between upper and lower positions. The solo driver must alternate between steering/shifting and the pedals, with a restricted road view while down. The controls must be responsive enough for skilled solo play, rather than a hard two-person lock.
- Two players should be able to communicate, coordinate a gear change, stop and start, turn and recover from mistakes. The vehicle's shared state is authoritative; each participant owns only their assigned controls. Design sensible neutral/release behavior when switching positions, exiting or disconnecting. No stuck throttle or duplicate control authority.
- Make the humor emerge naturally from physical constraints and teamwork. Use forgiving arcade physics, not detailed mechanical simulation. Exact handling, gear ratios, collision consequences and mobile input layout are prototype decisions.

First acceptance test after multiplayer: two independent clients can enter one vehicle, each operate their assigned controls, drive a short route and stop. A single client can complete the same route by switching positions. Verify reconnect, ownership transfer, mobile input and acceptable performance. The Director decides implementation assignments after demo hardening and multiplayer gates.

The same **small characters, oversized objects, divided responsibilities** principle can later be explored in boats and aircraft, without requiring identical control schemes.

## Cooperative stacking: Chihuahua shoulder tower

Owner likes this concept for later interaction prototypes. Small avatars can cooperatively reach high objects without relying on fixed puzzle scripts.

- The lower player deliberately crouches (existing hold C or mobile Crouch button, adapt for co-op). A nearby player looks at their shoulders and presses contextual Interact (proposed E or touch equivalent) to climb aboard. Crouching makes the rider offer intentional; no forced mounting.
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
- Already implemented: walk, sprint, jump, crouch (main), collision sliding and shallow wading. Ledge climb and climbing-specific stamina remain planned; later evaluate downhill sliding, swimming and diving. Maintain the existing baseline when adding traversal.
- Prototype acceptance: climb a short rock face, rest and descend safely; test camera/controls on desktop and older Android, then two clients helping each other on a ledge or rope without desync. The Director decides timing and ownership. No copied maps, assets, distinctive puzzles or exact mechanics from other games.

## Items, cooperative puzzles and optional activities (retained roadmap)

The owner confirmed these feature categories remain planned. Exact designs and scope are selected and assigned by the Director with owner review, not automatically implemented together.

- Build on the existing rock/corn item system: pickup, hold, carry, drop, charged throw, eating and placing in a compatible basket/cairn. No full inventory or completed puzzle system yet. Extend the item rules in Blood, not a parallel JS implementation.
- Useful handheld items: walkie-talkie, flashlight, rope, binoculars; additional playful candidates include megaphone, camera, umbrella, balloons, frisbee and portable radio.
- Original whimsical vehicles: vintage scooter, old-fashioned propeller plane, angular electric pickup and small boats. No licensed branding or copied commercial models.
- Social buildings and spaces: karaoke, an outdoor stage for live group conversations, camping and arcade-style activities. Music and sounds must be original or appropriately licensed; no mandatory external music service or imported protected tracks.
- Optional original environmental and cooperative puzzles: use items, switches, ropes, height and synchronized actions to discover viewpoints, open shortcuts or reveal playful surprises. Provide approachable solo opportunities and optional teamwork-heavy challenges; do not make a linear mandatory puzzle campaign. Prototype each with clear feedback, reachable mobile controls and validated shared state.
- Optional later mini-games: platforming/parkour, kart racing, first-person arena shooter and survival/battle-royale-style competitions in isolated areas/instances. These are retained future categories; specific rules, maps and reward design require review and must not turn the initial social exploration prototype into a combat game.

## Deferred creative sandbox and economy (discussion backlog)

Not part of the current demo. The owner is interested in a future personal-plot system: each player can have land, build a home and host friends. Consider creative Build Mode with original modular prefabs, immediate placement/rotation/scale/color, optional snapping, undo/redo and invited collaborators. No resource gathering, crafting recipes or construction timers. Budget objects per plot and stream only nearby plots; save validated object IDs and transforms instead of duplicating meshes.

Future player-run venues may host optional mini-games and charge in-game entry fees, with a possible separate license/rental mechanism for the host. The owner has expressed interest in eventual on-chain economy integration after the game is established; no chain implementation, token or payment design is approved at this stage. This is a design discussion, not approved monetization, real-money, blockchain, wagers or token implementation. Keep core exploration and free activities accessible. Ownership, persistence, currency and licensing are separate later decisions.

**Open community MCP (owner-confirmed 27 Dec):** anyone should eventually be able to use their own creative/coding agent to make compatible original assets and bring them into the game. Start with a validated scene/asset format and internal World agent tools, then publish an open interface for community discovery, creation/submission, previews, approved catalog publication and authorized placement (including future personal plots and venues). Do not permit arbitrary gameplay code, unreviewed global writes, unauthorized plot access or economy access. The goal is open participation without breaking the main demo's cartoon 3D visual identity or mobile performance. Full spec: [docs/community-mcp.md](docs/community-mcp.md). No MCP implementation in demo stabilization.

Additional proposed traversal: solo tree climbing using the same climb system as marked rock surfaces, with selected trunks and thick branches providing safe footholds, treetop views and optional treehouses.

## Sequencing and ownership

1. Preserve and harden Sunvale's existing first-person movement, rock/corn interactions and visual/audio presentation; mobile performance and scalable biome streaming remain open.
2. Small-room shared movement, proximity communication and resilient connectivity. The audio receiver/mix helper is not networked voice chat.
3. Extend the existing items into shared physical interactions, original optional puzzles, shoulder stacking, mountain/tree traversal and one cooperative car in independently tested slices; test the fun of each before expanding content.
4. Add approved additional items, vehicles, social spaces and mini-games in separately reviewed slices.
5. Explore creative plots/building and venue management later. Open community MCP asset creation/submission and authorized placement are retained plans; any in-game economy or potential on-chain integration requires separate scope and safeguards.

Simulation/Gameplay is the proposed lead for object and vehicle interactions; Models supplies appropriately scaled original meshes, Interface handles first-person controls and mobile reachability, Network synchronizes shared state, and Testing validates two-client and solo scenarios. Director owns assignment and approval. No implementation authorized by this document alone; future economy and on-chain interests do not authorize implementation.

See [VISION.md](VISION.md), [characters.md](characters.md), [world.md](world.md), [docs/milestones.md](docs/milestones.md) and [docs/browser-architecture.md](docs/browser-architecture.md).
