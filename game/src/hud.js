import { CONTROL_BAR } from "./layout";
import {
  readAudioSettings,
  setMuted,
  setVolume,
  onAudioSettingsChange,
} from "./audio_settings";

// The volume control, at the right end of the control bar under the map:
//
//   [back]                  ATTEMPTS 3      (speaker) ====o======  70%
//
// The speaker toggles mute (the same setting as the site's navbar button) and
// the slider sets the level.
//
// It is its own scene, launched once by the bootloader and never stopped, so it
// survives every scene change and does not need adding to each scene. It is
// last in init.js's scene list, which keeps it drawn and hit-tested above the
// others: a click on the slider is not also a click on the game below (which,
// on the splash and outro screens, would start the game).
//
// The attempts at the current stage (registry "attempts", see Game.countMiss)
// are here too, so they stay put while the game scene fades and restarts. Only
// shown while a stage is being played.
//
// The settings apply to Phaser's global sound manager, so every sound in every
// scene follows them without the scenes knowing.
//
// Sized generously: on a phone the whole canvas is scaled to about half size.

const Y = CONTROL_BAR.centerY;
const LABEL_RIGHT = CONTROL_BAR.right - 16;
const LABEL_WIDTH = 96;           // room for "MUTED" / "100%"
const TRACK_WIDTH = 180;
const TRACK_RIGHT = LABEL_RIGHT - LABEL_WIDTH - 12;
const TRACK_LEFT = TRACK_RIGHT - TRACK_WIDTH;
const SPEAKER_X = TRACK_LEFT - 44;
const SPEAKER_SCALE = 1.5;
const ATTEMPTS_RIGHT = SPEAKER_X - 44;
const KNOB = 18;
const HIT_HEIGHT = 56;

const COLOUR_ON = 0xffd166;     // the site's accent
const COLOUR_OFF = 0x5f7a84;
const TRACK_COLOUR = 0x3e6875;

export default class Hud extends Phaser.Scene {
  constructor () {
    super({ key: "hud" });
  }

  create () {
    this.createSpeakerTextures();

    this.left = TRACK_LEFT;

    this.speaker = this.add.sprite(SPEAKER_X, Y, "speaker")
      .setScale(SPEAKER_SCALE)
      .setInteractive({ useHandCursor: true });
    this.speaker.on("pointerdown", () => setMuted(!this.settings.muted));
    this.speaker.on("pointerover", () => this.speaker.setTint(0x3e6875));
    this.speaker.on("pointerout", () => this.speaker.clearTint());

    this.track = this.add.graphics();
    this.knob = this.add.rectangle(0, Y, KNOB, KNOB * 1.5, COLOUR_ON)
      .setStrokeStyle(2, 0x0e1b21);
    this.label = this.add.bitmapText(LABEL_RIGHT, Y, "pixelFont", "", 24)
      .setOrigin(1, 0.5);

    this.attempts = this.add.bitmapText(ATTEMPTS_RIGHT, Y, "pixelFont", "", 24)
      .setOrigin(1, 0.5)
      .setVisible(false);

    // A zone taller than the 4px track, so it is easy to grab.
    this.hit = this.add.zone(TRACK_LEFT + (TRACK_WIDTH / 2), Y, TRACK_WIDTH + (KNOB * 2), HIT_HEIGHT)
      .setInteractive({ useHandCursor: true });
    this.dragging = false;
    this.hit.on("pointerdown", (pointer) => {
      this.dragging = true;
      this.volumeFromPointer(pointer);
    });
    this.input.on("pointermove", (pointer) => {
      if (this.dragging) this.volumeFromPointer(pointer);
    });
    this.input.on("pointerup", () => { this.dragging = false; });
    this.input.on("gameout", () => { this.dragging = false; });

    this.apply(readAudioSettings());
    const unsubscribe = onAudioSettingsChange((settings) => this.apply(settings));
    this.events.once("shutdown", unsubscribe);
    this.events.once("destroy", unsubscribe);
  }

  update () {
    this.attempts.setVisible(this.scene.isActive("game"));
    const text = `ATTEMPTS ${this.registry.get("attempts") || 0}`;
    if (this.attempts.text !== text) this.attempts.setText(text);
  }

  volumeFromPointer (pointer) {
    const ratio = (pointer.x - this.left) / TRACK_WIDTH;
    // Steps of 5%, so the label does not flicker through every value.
    setVolume(Math.round(Math.min(1, Math.max(0, ratio)) * 20) / 20);
  }

  apply (settings) {
    this.settings = settings;
    this.sound.mute = settings.muted;
    this.sound.volume = settings.volume;
    this.draw();
  }

  draw () {
    const { muted, volume } = this.settings;
    const colour = muted ? COLOUR_OFF : COLOUR_ON;
    const filled = TRACK_WIDTH * volume;

    this.speaker.setTexture(muted || volume === 0 ? "speaker_muted" : "speaker");

    this.track.clear();
    this.track.fillStyle(TRACK_COLOUR, 1);
    this.track.fillRect(this.left, Y - 3, TRACK_WIDTH, 6);
    this.track.fillStyle(colour, 1);
    this.track.fillRect(this.left, Y - 3, filled, 6);

    this.knob.setPosition(this.left + filled, Y).setFillStyle(colour);
    this.label.setText(muted ? "MUTED" : `${Math.round(volume * 100)}%`);
  }

  // Drawn rather than loaded, like the editor's trash icons. White, so the
  // hover tint works the same as on the other buttons.
  createSpeakerTextures () {
    if (this.textures.exists("speaker")) return;

    const body = (icon) => {
      icon.fillStyle(0xffffff, 1);
      icon.fillRect(3, 12, 7, 8);                 // box
      icon.fillTriangle(9, 12, 18, 4, 18, 16);    // cone, top half
      icon.fillTriangle(9, 20, 18, 28, 18, 16);   // cone, bottom half
      icon.fillRect(9, 12, 9, 8);
    };

    const on = this.make.graphics({ x: 0, y: 0, add: false });
    body(on);
    on.fillRect(21, 13, 2, 6);                    // small wave
    on.fillRect(25, 10, 2, 12);                   // big wave
    on.fillRect(23, 11, 2, 2);
    on.fillRect(23, 19, 2, 2);
    on.generateTexture("speaker", 32, 32);
    on.destroy();

    const off = this.make.graphics({ x: 0, y: 0, add: false });
    body(off);
    // A pixel X beside the cone.
    for (let i = 0; i < 8; i++) {
      off.fillRect(21 + i, 12 + i, 2, 2);
      off.fillRect(28 - i, 12 + i, 2, 2);
    }
    off.generateTexture("speaker_muted", 32, 32);
    off.destroy();
  }
}
