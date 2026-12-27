# Open community MCP — JSON creator

**Goal:** anyone tells their AI agent "build a palace with blue windows here." The agent sends JSON, not a model file or code. Our server automatically validates and places it, and each player's browser builds/draws it with the same Three.js renderer. No further AI or routine human review.

## How it works

1. Publish a simple versioned JSON schema and examples: allowed Three.js shapes (box, cylinder, cone, sphere, extruded outline/arc), sizes, positions, rotations, approved colors/materials (brick, wood, glass, etc.) and object placement.
2. Agent combines shapes and submits the description through MCP. Example format (illustrative, not implemented):

```json
{
  "version": 1,
  "parts": [
    {"shape": "cylinder", "radius": 3, "height": 8, "position": [0,4,0], "material": "brick"},
    {"shape": "box", "size": [0.8,1.5,0.12], "position": [0,4,3], "material": "glass", "color": "blue"}
  ],
  "placement": {"position": [24,0,17], "yaw": 0}
}
```

3. Use the [world coordinate convention](../world.md): cursor/touch selects X/Z with yaw, server validates the world position/height and footprint; the agent receives the chosen point rather than guessing it. Preview and optional snapping make placement precise.
4. CPU-only server (8 GB Hetzner as initial assumption) checks schema, finite dimensions, part/geometry budgets, permitted materials, collisions/placement, permissions and quotas. Store validated JSON and send it to relevant players. No GPU or AI service required; concurrent capacity must be load-tested.
5. JavaScript/Three.js constructs the shapes from the same versioned rules and material library. Same JSON means same geometry; no guesses. Cache, instance, cull and stream nearby objects.
6. Valid permitted objects appear immediately. Return clear errors for invalid data so the user's agent can correct it. Optional preview in the actual game renderer; edit/delete own objects.

Open participation, not unrestricted global writes. No uploads of meshes, executable code, external URLs, arbitrary shaders or economy access. Rate limits, reports, removal/rollback and moderation for abuse. The built-in visual options enforce style without a second AI. Automatic checks cannot guarantee perfect aesthetic/content moderation.

Start with a single building and matching collision, then furniture and decorations; grow the allowed geometry/material library, and later plots and community venues. No blockchain prerequisite. This is a future feature specification, not already implemented.

## Reuse these existing tools

- [Three.js Editor](https://threejs.org/editor/): manual creation/editing without AI; export JSON for trusted internal work. Use [TransformControls](https://threejs.org/docs/pages/TransformControls.html) and [Raycaster](https://threejs.org/docs/pages/Raycaster.html) for a minimal in-game visual creator sharing the same JSON format.
- [Geometry examples](https://threejs.org/examples/webgl_geometries.html), [RoundedBoxGeometry](https://threejs.org/docs/pages/RoundedBoxGeometry.html), [Shape](https://threejs.org/docs/pages/Shape.html) + [ExtrudeGeometry](https://threejs.org/docs/pages/ExtrudeGeometry.html), [LatheGeometry](https://threejs.org/docs/pages/LatheGeometry.html): built-in 3D shapes, rounded corners, outlined walls/arches and revolved profiles. Use them for our allowed JSON fields instead of writing geometry algorithms.
- [ObjectLoader](https://threejs.org/docs/pages/ObjectLoader.html) reads native Three.js JSON; use for trusted internal assets or validated converted output, not unrestricted public scene JSON. [InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html) for repeated windows/bricks.
- [Official MCP Three.js example](https://github.com/modelcontextprotocol/ext-apps/tree/main/examples/threejs-server): useful integration reference, **not** our public API because it executes JavaScript. Keep the public creator strictly data-only.

Our team and players can use the manual Studio and reusable preset descriptions without an AI model at all. The MCP and UI call the same validated builder.
