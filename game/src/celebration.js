import { MAP_OFFSET_X, MAP_OFFSET_Y, MAP_WIDTH, MAP_HEIGHT } from "./layout";

// The big messages in the middle of the map.

// "HIT!" in the middle of the map with stars bursting around it, shown when the
// ball rings the bell. The scene restarts shortly after, which cleans it all up.

// How long the scene keeps running before it fades out. The site opens its
// dialog half a second after the bell (BELL_DIALOG_DELAY in src/PlayPage.jsx),
// so the text is fully readable by then.
export const CELEBRATION_MS = 1000;

const COLOURS = [0xffd166, 0xffffff, 0xff6b6b, 0x7ae582, 0x6ec6ff, 0xff9ff3];
const BURSTS = 6;
const DEPTH = 1000;
const STAR = "star";

export function celebrate (scene) {
  const x = MAP_OFFSET_X + (MAP_WIDTH / 2);
  const y = MAP_OFFSET_Y + (MAP_HEIGHT / 2);

  createStarTexture(scene);

  const stars = scene.add.particles(0, 0, STAR, {
    speed: { min: 120, max: 480 },
    angle: { min: 0, max: 360 },
    rotate: { start: 0, end: 360 },
    scale: { start: 1.4, end: 0, random: [0.6, 1.8] },
    lifespan: { min: 500, max: 1000 },
    gravityY: 300,
    tint: COLOURS,
    emitting: false,
  }).setDepth(DEPTH);

  // One burst behind the text at once, then smaller ones at random spots.
  stars.explode(30, x, y);
  for (let i = 1; i < BURSTS; i++) {
    scene.time.delayedCall(i * 90, () => stars.explode(
      Phaser.Math.Between(10, 18),
      x + Phaser.Math.Between(-280, 280),
      y + Phaser.Math.Between(-200, 200)
    ));
  }

  const text = scene.add.bitmapText(x, y, "title", "HIT!", 360)
    .setOrigin(0.5)
    .setTint(0xffd166)
    .setDropShadow(6, 6, 0x0e1b21, 1)
    .setDepth(DEPTH + 1)
    .setScale(0)
    .setAngle(Phaser.Math.Between(-12, 12));

  scene.tweens.add({ targets: text, scale: 1, duration: 250, ease: "Back.easeOut" });
}

// "ATTEMPTS" with the number above, below and on both sides, shown as the stage
// comes back after a miss. Purely decoration: it takes no input and fades by
// itself, so the next shot never has to wait for it.
export function showAttempts (scene, attempts) {
  if (!attempts) return;

  const write = (message) => scene.add.bitmapText(0, 0, "title", message, 100)
    .setOrigin(0.5)
    .setDropShadow(3, 3, 0x0e1b21, 1);

  const word = write("ATTEMPTS");
  const numbers = Array.from({ length: 4 }, () => write(String(attempts)).setTint(0xffd166));
  const [top, right, bottom, left] = numbers;
  const aside = (word.width / 2) + 32 + (top.width / 2);
  top.setY(-80);
  bottom.setY(80);
  left.setX(-aside);
  right.setX(aside);

  const message = scene.add.container(
    MAP_OFFSET_X + (MAP_WIDTH / 2), MAP_OFFSET_Y + (MAP_HEIGHT / 2), [word, ...numbers]
  )
    .setDepth(DEPTH)
    .setScale(0.6);

  scene.tweens.add({ targets: message, scale: 1, duration: 150, ease: "Back.easeOut" });
  scene.tweens.add({
    targets: message, alpha: 0, delay: 750, duration: 350, onComplete: () => message.destroy()
  });
}

// Drawn rather than loaded, like the editor's icons. White, so it can be tinted.
function createStarTexture (scene) {
  if (scene.textures.exists(STAR)) return;

  const points = Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 ? 6 : 15;
    const angle = (i * Math.PI / 5) - (Math.PI / 2);
    return { x: 16 + (Math.cos(angle) * radius), y: 16 + (Math.sin(angle) * radius) };
  });

  const icon = scene.make.graphics({ x: 0, y: 0, add: false });
  icon.fillStyle(0xffffff, 1);
  icon.fillPoints(points, true);
  icon.generateTexture(STAR, 32, 32);
  icon.destroy();
}
