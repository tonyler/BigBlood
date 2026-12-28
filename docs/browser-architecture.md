# Browser architecture

- **Client:** JavaScript game rules and fixed-step simulation, with Three.js for rendering. Separate state/physics from visuals; scene objects consume game state. Desktop keyboard/mouse and mobile touch. Keep WebGL2 support, adaptive resolution, context recovery and asset budgets.
- **World:** seeded continuous terrain, regions streamed around players, cull/downgrade distant rendering without dropping relevant gameplay state. Collision shapes match visible objects. Use reusable assets and deterministic versioned world/object descriptions.
- **Solo deployment:** static GitHub Pages build and project-subpath-safe asset URLs. No server needed for the initial redesign.
- **Multiplayer now:** up to 10 browsers connected directly over WebRTC, found through public Nostr relays with Trystero, opt-in proximity voice with mute. No server of our own; see [v3](../v3/README.md#playing-together).
- **Later multiplayer:** small authoritative rooms, shared state and validated inputs, reconnect, scoped item/vehicle ownership, WebSockets. Server transport/hosting not yet implemented.
- **Later creator:** public MCP schema and authenticated JSON creation endpoint; ordinary CPU server validates, stores and distributes descriptions. Each browser constructs and renders nearby objects. See [community MCP](community-mcp.md).
- **Later persistence:** permissioned plots/venues, storage and quotas; no speculative blockchain or payment implementation.

See [renderer](renderer.md), [graphics](../graphics.md) and [milestones](milestones.md). Legacy Blood architecture is historical; existing Sunvale [implementation evidence](sunvale/README.md) is not a new technology requirement.
