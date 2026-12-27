# Graphics — BigBlood

**Single target:** evolve Sunvale's cartoon indie-style 3D appearance, with richer visual detail and cohesive original assets. Use Three.js for everything. V2 was concept art only; do not merge its style or code into the new game. No low-poly mandate, no photorealism.

[Play](https://tonyler.github.io/BigBlood/) · [Original v1](https://tonyler.github.io/BigBlood/v1/)

![Sunvale pond](docs/v3/pond.jpg)

- Warm rolling green/gold hills, winding trails, organic tree crowns, expressive grass, rocks, ponds, clear sky and layered mountain views.
- Natural variation, appealing silhouettes, soft color transitions and readable shadows. Match the rounded cartoon Chihuahua paws and future full-body avatars.
- Buildings, items, vehicles and future props share the same world palette, lighting and believable scale. Use original meshes, Three.js built-in geometries, materials and approved offline artwork as needed.
- Quality comes from detail where players see it, not high polygon counts everywhere. Use instancing, batching, LOD, view/distance culling, compressed textures, resolution tiers, cheap distant vegetation and bounded shadows/reflections. Avoid unnecessary costly shaders, transparency and post-processing.
- Desktop target 60 FPS; older supported Android 30 FPS. Measure actual p50/p95 frame time, draw calls, triangle/instance counts, memory, startup and compressed cold-load size. Compare same camera and resolution against v1; targets are not verified performance.

Graphics/World leads own art and assets; Testing owns reproducible measurements. [Renderer plan](docs/renderer.md) defines technology. [Community creator](docs/community-mcp.md) uses the same visuals and palette. Original or license-reviewed assets only; no private references or copied copyrighted designs.
