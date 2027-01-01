# Squad Zero

An original 3D bridge-defense shooter with 1,000 levels. Pure WebGL2, no dependencies, no build step.
Gunfire uses an embedded ElevenLabs sound effect. Models, music and other sounds are procedural. Music plays in the lobby and on the result screen. A one-shot start cue plays when entering a level or boss practice. If autoplay is blocked, tap the lobby music button. During gameplay, gunfire, impacts and pickups carry the audio feedback.

## Play

Download the whole repository and open `index.html` in a browser.

| Action | Touch | Keyboard / mouse |
|---|---|---|
| Move freely across the road | Drag | Mouse, hold arrow keys or A / D |
| Pause | Pause button | P or Esc |

## Features

- Move continuously across the full road. The blue guide marks the squad center used for gates and danger zones.
- Each soldier fires straight ahead from their own muzzle. Moving sideways only affects future shots. Enemy groups show estimated squad requirements.
- Enemies pursue you and telegraph their attacks. Dodge out of the red circle or shoot them during the wind-up. A level is won only when every enemy is gone.
- All gates let projectiles pass. Shooting cannot change the displayed value.
- Nine weapons include the flamethrower, grenade launcher and railgun. Supply pods upgrade or swap the standard weapon while specialists keep their equipment.
- Mid-wave upgrades apply automatically. A brief notification shows the bonus while movement and firing continue.
- Gates approach at enemy speed. Align with a gate when it reaches the squad to collect its bonus. Reinforcements bring mixed weapons. Rate and power gates also rearm two soldiers.
- The bridge stays fixed. In portrait mode the near deck extends beyond the screen and the camera follows the squad sideways. Enemies disappear without staining the road. Enemies advance at 6.4 units/second until they stop to attack or are slowed by frost.
- Enemies hold their horizontal position until the last 5.8 units. Only the front attackers turn toward the squad. Shield guards absorb part of the first hit.
- Seven enemy types, four bosses, and special levels: horde (x5), supply (x7) and big boss (x0).
- Permanent squad upgrades and an armory.

## Bosses and squad

Use 首领练习 on the home screen to face any boss without changing progress. The four variants use pounces, beams, staggered artillery and summons. Below 35% health the boss attacks more frequently.
The starting squad includes riflemen, a medic, a hooded marksman and a grenadier. The medic restores wounded allies, the marksman fires penetrating rounds and the grenadier throws explosives. Shoulder cannon troops, flamethrower operators, hovering arc units and tracked machine gunners can join during a battle.

## Supply pods

Shoot a moving pod before it passes. Its number shows the remaining direct-hit points. Pods start at 8, 15, 25, 50 or 100 depending on squad size when they appear. Each pistol, machine gun, flamethrower or shotgun projectile removes one point. Frost removes two, arc three, grenades four, rail five and rockets six. The piercing ammo perk adds one point per hit. Splash damage and enemy explosions do not count.

At zero, recruits leap out of the pod and join the moving formation as they land. Weapon changes are immediate. Personnel pods add soldiers, weapon pods change or upgrade standard weapons, and specialist pods recruit three of the displayed unit. Vehicle pods deploy a motorcycle with alternating machine guns, an armored rocket carrier or a hovering rail gunship. They follow the squad and fire independently from their own gun mounts. Collecting a duplicate adds 35% of its base damage. Vehicle crews are separate from the infantry counter. No activation button is needed.

## Difficulty model

`D(L) = [1 + 9 * ln(1 + L/25) / ln 41] * wave(L mod 10)`, clamped to 1-10 (`js/data.js`).

The log term sets the long-term rise; the wave makes a sawtooth every ten levels: easy restart, a small peak at x5, a breather at x7 and the highest peak at x0.
`D` drives enemy health, enemy count, trap-gate chance, mixed-formation chance and boss attack rate.
The level corrections (`TUNE`) were calibrated for the original lane controls. Free movement changes pass rates.
After repeated losses on a level, enemy health drops 6% per loss, up to 24%.

## Structure

| File | Contents |
|---|---|
| `index.html` | Page, menus and styles |
| `js/data.js` | Scene palette, save data, upgrades, weapons, cards |
| `js/audio.js` | Sound effects, music and win/lose themes |
| `js/game.js` | Level generation and game rules (no rendering) |
| `js/ui.js` | Menus, level map, HUD, input |
| `js/models.js` | Math, geometry and all 3D models |
| `js/engine.js` | WebGL2 renderer, shaders, camera, animation |

## 中文说明

原创 3D 守桥射击闯关小游戏，共 1000 关。下载整个仓库，用浏览器打开 `index.html` 即可游玩。

## Art direction

[Original fortress bridge concept, option 1 (PNG)](docs/art/fortress-concept-01.png)
