# Gameplay roadmap

Features are planned unless marked implemented in [DEMO.md](DEMO.md). The Director assigns individual slices; keep exploration free and playful rather than a compulsory campaign.

## Items and interaction

Build on rock/corn pickup, hold, drop, throw, eat and placement in compatible containers. V3 also has binoculars, a radio, a lighter and a rope, single-player for now; [how to add an item](v3/README.md#add-an-item). When multiplayer arrives, one player holds the rope while another climbs, and the radio carries voices. Future items: flashlight; playful megaphone, camera, umbrella, balloons, frisbee, portable radio. Keep contextual first-person controls and touch alternatives. Validate ownership, reach, collisions and shared state.

## Cooperative vehicles

Chihuahua avatars are half human height. A human-size manual car is intentionally awkward:
- Upper player sees road, handles wheel and gear lever. Lower player sees footwell, handles accelerator, brake and clutch.
- Solo player switches positions with Up/Down (touch equivalent) and operates both roles by skill, not a forced second-player lock.
- Contextual controls, forgiving arcade physics, authoritative shared car state, safe release on exit/disconnect and no stuck controls. Test solo and two-client drive/stop.
- Later: original vintage scooter, retro propeller aircraft, angular electric pickup, boats and other funny vehicles; no licensed vehicle models required. Shared responsibilities may include paired paddling, furniture carrying, crane or glider.

## Traversal and cooperation

Walk, run, sprint, jump, crouch and wade already exist in legacy main. Future mountain and selected tree climbing: reachable grips, hold Grab, move/release, optional climbing-only stamina, resting ledges, solo routes plus difficult cooperative paths. Support pulling a friend up and rope anchors. No forced hunger/survival loop. Later consider swimming, diving and downhill sliding.

Shoulder stacking: lower player deliberately crouches; nearby player aims at shoulders and interacts to climb. Carrier can stand/walk; rider looks and uses items independently. Dismount at will, consent/release, collision/clearance and disconnect handling. First test two, then optionally three avatars; no complex ragdoll needed.

Optional environmental puzzles involving pressure, switches, tools, ropes, height and synchronized actions. Clear feedback and approachable solo options; teamwork can unlock shortcuts or playful surprises. No mandatory linear puzzle campaign.

## Social spaces and mini-games

Proximity voice/text; hangout areas, karaoke, stage for group conversations or Spaces, camping and arcade venues. Optional later separate activities: platforming/parkour, kart racing, arena FPS and survival/battle-royale-style competitions. Keep mini-games opt-in and separate from peaceful shared-world exploration. Use original or licensed music.

## Build mode and community

Personal plots with simple creative building: modular original pieces, place/rotate/scale/color, optional snapping, undo/redo and invited collaborators. No Minecraft-style crafting, resource gathering or wait timers. Validate permissions, placement and object budgets; persist IDs/transforms and stream nearby content.

[Open community MCP](docs/community-mcp.md): user agent sends JSON; game creates assets automatically in Three.js. No extra AI or routine human review.

Future player-run mini-game venues with possible in-game entry fees and licenses/rental fees for hosts. Core exploration remains accessible. Economy, any on-chain integration and ownership details are deferred decisions; no real-money/wallet/token/wager implementation authorized.

## Ownership

Gameplay owns JavaScript mechanics; graphics/models own visual assets; Interface owns first-person controls and mobile reachability; Network validates shared state; Testing verifies both single-client and co-op scenarios. Director assigns and reviews each slice. See [roadmap](docs/milestones.md).
