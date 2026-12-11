<!-- modèle : gemini-3.1-pro-preview -->

Here is a comprehensive, actionable checklist to bridge the gap between your current real-time render and the premium target concept. Since you are targeting mobile (WebGL2) using pure code (no textures/models), we will rely heavily on modern R3F/drei features, specific math, and shader-level tricks.

---

### 1. Overall Look & The "Premium" Feel
Your current render suffers from the "digital plastic" curse: cold light, perfectly sharp edges, and default specular highlights. The target render feels premium because it mimics a **macro photograph of tactile, fuzzy toys in golden-hour sunlight**. 
*   **The Fix:** You must eliminate all perfect 90-degree angles (use bevels), kill the plastic shine (high roughness), replace the stark blue background with a warm gradient or fog, and introduce a Fresnel/velvet effect to the characters.

### 2. Exact Light Setup (10-Unit Scene)
Ditch standard ambient light. For mobile performance, a Hemisphere light combined with a single Directional light (for shadows) is the most efficient way to get premium outdoor lighting.

*   **Tone Mapping:** *Crucial.* Ensure your `<Canvas>` is set to `gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.2 }}`.
*   **Sun (DirectionalLight):** Warm sunset.
    *   Color: `#ffd9b3`
    *   Intensity: `2.5` (Physically correct units in r187)
    *   Position: `[5, 8, 3]` (Creates the long, soft diagonal shadows seen in the concept).
    *   Shadows: `castShadow` true. Set `shadow-mapSize={[1024, 1024]}`. Set `shadow-bias={-0.0005}` to fix acne. Use `shadow-camera-near={0.5}` and `shadow-camera-far={20}` tightly around your 10-unit farm.
*   **Sky/Bounce (HemisphereLight):** Replaces AmbientLight.
    *   Sky Color: `#7fb6f5` (Soft blue)
    *   Ground Color: `#c88647` (Warm dirt bounce)
    *   Intensity: `1.5`
*   **Environment (Optional but recommended):** `<Environment preset="sunset" environmentIntensity={0.5} />` from drei gives cheap, gorgeous ambient lighting.

### 3. Materials (Killing the Plastic)
Do not use `MeshToonMaterial` (it creates harsh cell-shading, not soft toys). Avoid default `MeshStandardMaterial` for characters. 

*   **Guinea Pigs (The "Fuzz"):** Use `MeshPhysicalMaterial`. The secret to the fuzzy/felt look without textures is the **Sheen** property, which simulates micro-fibers catching light at grazing angles.
    ```jsx
    <meshPhysicalMaterial 
      color="#e67e22" 
      roughness={0.8} 
      metalness={0.0} 
      clearcoat={0.0}
      sheen={1.0} // The magic fuzz property
      sheenColor="#ffcda8" // Lighter, warmer version of base color
      sheenRoughness={0.5}
    />
    ```
*   **Wood, Dirt, Grass, Hay:** Use `MeshStandardMaterial`. Set `roughness={0.9}` to `1.0` and `metalness={0.0}`. The current render is way too shiny. 
*   **Eyes:** Make them pop. `MeshStandardMaterial` with `color="#111111"`, `roughness={0.1}`, `metalness={0.8}`. Add a tiny white sphere slightly offset for the procedural catchlight.

### 4. Shape Language & Proportions (Procedural)
*Everything* must be rounded. Hard edges break the miniature toy illusion. Use drei's `<RoundedBox>` for almost everything environmental.

*   **Grass Tiles:** `<RoundedBox args={[1, 0.25, 1]} radius={0.08} smoothness={4} />` (Assume grid is 1x1 unit). Top half colored grass, bottom half colored dirt (use two overlapping rounded boxes or a simple custom shader).
*   **Guinea Pigs:** Start with a deformed `<Sphere>` or `<Capsule>`.
    *   Body: `<Capsule args={[0.4, 0.5, 4, 16]} rotation={[0, 0, Math.PI / 2]} />` (Scale Y and Z to flatten them slightly).
    *   Ears: `<Capsule args={[0.08, 0.05]} />` flattened on the Z-axis.
*   **Cactus:** Center: `<Capsule args={[0.3, 0.8]} />`. Arms: `<Capsule args={[0.15, 0.3]} />` rotated 45 degrees. 
*   **Shed:** 
    *   Base: `<RoundedBox args={[2.5, 2, 2.5]} radius={0.1} />`
    *   Roof: Use a `<Cylinder args={[1.8, 1.8, 3, 3]} rotation={[Math.PI / 2, 0, 0]} />` (3 segments makes a triangle).
*   **Hay:** Three overlapping `<RoundedBox args={[0.6, 0.4, 0.6]} radius={0.15} />`, rotated randomly by 5-10 degrees to look organic.

### 5. Color Palette (Target Hex Values)
Your current colors are too saturated and neon. Use these softer, warmer pastels:
*   **Grass (Checkerboard):** Light: `#9dc44d`, Dark: `#8ab933`
*   **Dirt/Base:** `#7d5232`
*   **Wood (Shed/Fences):** `#d19c60`
*   **Roof:** `#d35b45` (Terracotta, not pure red)
*   **Guinea Pig Orange:** `#e27a24`
*   **Guinea Pig White:** `#faf5ee` (Never use pure `#ffffff`)
*   **Background/Sky:** Soft gradient from `#a1cff5` (top) to `#fdf0d5` (bottom). (Implement via `<color attach="background" args={['#a1cff5']} />` + `<fog attach="fog" args={['#fdf0d5', 10, 25]} />`).

### 6. Post-Processing vs. Mobile Performance
Full post-processing (`EffectComposer`) will halve your framerate on a mid-range tablet. Here is how to handle it:

*   **Do NOT use Bloom.** It's too expensive and makes things look muddy.
*   **Do NOT use SSAO.** Instead, use R3F's `<ContactShadows>` or `N8AO` if you must.
    *   *Mobile Cheat:* Use `<ContactShadows opacity={0.6} scale={10} blur={2} far={2} resolution={512} color="#4a3b2c" />` placed directly on top of the grass tiles. It fakes ambient occlusion under the characters perfectly for almost zero cost.
*   **Depth of Field (DoF):** This is what makes the target look like a miniature.
    *   *Mobile approach:* Use `@react-three/postprocessing` `<DepthOfField focusDistance={0} focalLength={0.02} bokehScale={2} height={480} />`. Hardcode the `height` to a low resolution (480) to save mobile GPU.
    *   *Zero-cost alternative:* Use `<fog>` matching your background color. It naturally fades out the back of the grid, mimicking depth without the blur overhead.

### 7. Camera & Framing
Your current render uses an isometric-style Orthographic camera (or perspective placed very strangely). The target uses a **Perspective camera with a narrow Field of View (FOV)** to compress depth, making it look like a macro lens.

*   **Setup:** `<PerspectiveCamera makeDefault position={[0, 8, 12]} fov={30} />`
*   **Why?** A low FOV (30 or below) pulled further back flattens the perspective (approaching orthographic) but keeps realistic depth, which is vital for the miniature toy look.

---

### The Top 10 Changes for the Biggest Impact (Ordered by ROI)

1.  **ACESFilmic Tone Mapping** *(Cost: Zero)*. Just adding this to the `<Canvas>` instantly fixes the harsh, blown-out colors and makes lighting photorealistic.
2.  **Roughness to 0.9+** *(Cost: Zero)*. Change all your environment and character materials to have high roughness. The plastic look will vanish immediately.
3.  **Use `<RoundedBox>` for everything** *(Cost: Low)*. Swap your sharp box geometries for drei's rounded boxes. Bevels catch the light and create that premium, soft 3D look.
4.  **Implement Sheen for Guinea Pigs** *(Cost: Very Low)*. Swap standard materials for `MeshPhysicalMaterial` with `sheen={1.0}`. This gives them the plush, fuzzy felt look without expensive fur shaders.
5.  **Hemisphere + Warm Directional Light** *(Cost: Low)*. Delete basic ambient/point lights. Use the Sunset Hex colors provided above.
6.  **Narrow Camera FOV (30)** *(Cost: Zero)*. Move the camera back and narrow the FOV. This creates the "macro toy photography" perspective.
7.  **Add Warm Fog** *(Cost: Zero)*. Add `<fog attach="fog" args={['#fdf0d5', 8, 20]} />`. This creates instant atmospheric depth and hides the harsh edge of the world cheaply.
8.  **Update the Color Palette** *(Cost: Zero)*. Swap the neon/primary colors for the pastel/warm hex codes provided.
9.  **Replace SSAO with ContactShadows** *(Cost: Med)*. Instead of full-screen AO, place a single blurry `<ContactShadows>` plane on the ground. It grounds the characters beautifully.
10. **Low-Res Depth of Field** *(Cost: High/Med)*. If the tablet maintains 60fps after the above, add a subtle DoF pass rendered at a low internal resolution to truly sell the miniature aesthetic.
