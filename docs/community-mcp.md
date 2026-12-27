# Open community MCP — deterministic JSON creator

Owner decision, 27 December 2026: anyone can use their own AI agent to create objects in BigBlood, with no 3D modeling skill, no second AI and no manual approval step.

## The experience

A player tells their agent: "Create a palace with blue windows and place it here." The agent sends a simple **JSON description**, not a 3D model file, script, GLB, image or natural-language instruction for a second AI. The server validates allowed values and placement, stores the description and shares it with nearby players. The game constructs the object using the same Three.js rendering system, with its own shapes, approved styles and materials. If validation passes, the object appears immediately in the permitted location. If it fails, return a clear field-level explanation so the user's agent can correct it.

## Minimal first version

Publish short documentation and examples for a small versioned JSON format. It describes:
- Shapes: box, cylinder, cone, sphere, extruded outline/arc; later curved surfaces, arches, roof profiles and other reusable shapes. Each has defined numeric parameters with units (metres), e.g. radius, height, arc start/end and controlled segment count.
- Approved material IDs such as stone, wood, brick, glass; color from permitted palettes or bounded values; no arbitrary shaders or external textures.
- A list of parts with local position, rotation and dimensions; an object/world placement transform and designated collision representation.

An agent combines these parts into a palace, furniture, decorative items or other permitted objects. The game turns each recognized shape into geometry with ordinary deterministic code, using Three.js geometry APIs and the main game's material library. The same validated description and builder/material version reproduce the same object geometry, independently of AI; lighting/camera may differ by device. Unsupported requests fail explicitly, not magically generate new geometry. Start small and add more shape types as needed.

Example illustrative format (not an implemented API):
```json
{
  "version": 1,
  "name": "blue-window tower",
  "parts": [
    {"shape": "cylinder", "radius": 3, "height": 8, "position": [0,4,0], "material": "brick", "color": "warm_sand"},
    {"shape": "box", "size": [0.8,1.5,0.12], "position": [0,4,3], "material": "glass", "color": "blue"}
  ],
  "placement": {"position": [24,0,17], "yaw": 0}
}
```

Actual schema, palette, materials and coordinate convention must be documented and tested before public use.

## Server and game responsibilities

- An ordinary CPU-only Hetzner server (8 GB RAM as initial planning assumption) receives MCP requests, authenticates the player, validates JSON/sizes, permissions, quotas, collisions/placement and complexity, stores versioned descriptions, and serves relevant objects to the clients. No GPU rendering, no server-side Blender and no subsequent AI required. Actual concurrent-player capacity needs load tests.
- Three.js on each player's browser constructs geometry and draws nearby objects using the same main renderer and lighting. Build once when needed, cache/reuse, cull, unload distant assets and limit geometry/texture complexity. The server validates using the same versioned shape limits and bounds; authoritative gameplay collision/placement remains in game-logic code (currently Blood).
- Keep the interface simple: read schema/examples and allowed styles; validate/preview (optional); create/place; edit/delete own objects. Use a single create-and-place request for the common case. Optional Studio preview shows what the game actually renders, not a separate renderer.
- Automatically accept and place valid creations without a human or AI review queue. Enforce style by the built-in materials, shapes, palette and rules; deterministic validation can reject unsuitable input, but do not claim perfect visual or content moderation. Rate limits, permissions, safe defaults, reports, removal/rollback and moderation for abuse are necessary for a public community. No requirement for a vision model; no second AI after the user's submission.

## Safety, budgets and openness

Anyone should be able to access public documentation and contribute after normal sign-in/placement permission. Creation does not permit arbitrary edits to another player's plot or the global map. No arbitrary executable code, external URLs, uploaded meshes, textures, shaders, command execution, economic privileges or server administration. Strict schema, finite numeric values, bounded object sizes/part counts, allowed material IDs, collision checks, rate limits, per-plot budgets and immutable versions. Do not silently drop unsupported parts. Maintain original cartoon art identity and mobile performance with the same renderer. No blockchain, wallet or payment requirement for this creator system.

## Staging

1. Finish main's Three.js graphics redesign and establish a reusable visual/physics contract; V2 is concept only.
2. Demonstrate one locally authored JSON building (round tower and blue windows) that renders reproducibly and has matching collision. Test on desktop and Android.
3. Add a minimal MCP endpoint on a small CPU server with automatic validation, persistence and placement; demonstrate a user's own agent creating and placing a new object without additional AI or approval.
4. Extend to furniture, decorations, buildings, authorized plots and eventually more community structures/venues. Future in-game economy or on-chain integration is separate.

Documented plan, not already implemented. Director assigns the work after the graphics/simulation decisions. See [renderer redesign](renderer.md), [graphics](../graphics.md), [gameplay](../gameplay.md), and [milestones](milestones.md).
