import { RIGHT_COLUMN_X, CANVAS_HEIGHT } from "./layout";
import {
  readAudioSettings,
  setMuted,
  setVolume,
  onAudioSettingsChange,
} from "./audio_settings";

// The volume control, in the bottom of the right gutter: a speaker icon that
// toggles mute (the same setting as the site's navbar button) and a slider for
// the level.
//
// It is its own scene, launched once by the bootloader and never stopped, so it
// survives every scene change and does not need adding to each scene. It is
// last in init.js's scene list, which keeps it drawn and hit-tested above the
// others: a click on the slider is not also a click on the game below (which,
// on the splash and outro screens, would start the game).
//
// The settings apply to Phaser's global sound manager, so every sound in every
// scene follows them without the scenes knowing.

const TRACK_WIDTH = 80;
const TRACK_Y = CANVAS_HEIGHT - 44;
const SPEAKER_Y = CANVAS_HEIGHT - 88;
const KNOB = 14;
const HIT_HEIGHT = 32;

const COLOUR_ON = 0xffd166;     // the site's accent
const COLOUR_OFF = 0x5f7a84;
const TRACK_COLOUR = 0x3e6875;

export default class Hud extends Phaser.Scene {
  constructor () {
    super({ key: "hud" });
  }

  create () {
    this.createSpeakerTextures();

    this.left = RIGHT_COLUMN_X - (TRACK_WIDTH / 2);

    this.speaker = this.add.sprite(RIGHT_COLUMN_X, SPEAKER_Y, "speaker")
      .setInteractive({ useHandCursor: true });
    this.speaker.on("pointerdown", () => setMuted(!this.settings.muted));
    this.speaker.on("pointerover", () => this.speaker.setTint(0x3e6875));
    this.speaker.on("pointerout", () => this.speaker.clearTint());

    this.track = this.add.graphics();
    this.knob = this.add.rectangle(0, TRACK_Y, KNOB, KNOB * 1.5, COLOUR_ON)
      .setStrokeStyle(2, 0x0e1b21);
    this.label = this.add.bitmapText(RIGHT_COLUMN_X, TRACK_Y + 22, "pixelFont", "", 16)
      .setOrigin(0.5);

    // A zone taller than the 4px track, so it is easy to grab.
    this.hit = this.add.zone(RIGHT_COLUMN_X, TRACK_Y, TRACK_WIDTH + KNOB, HIT_HEIGHT)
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
    this.track.fillRect(this.left, TRACK_Y - 2, TRACK_WIDTH, 4);
    this.track.fillStyle(colour, 1);
    this.track.fillRect(this.left, TRACK_Y - 2, filled, 4);

    this.knob.setPosition(this.left + filled, TRACK_Y).setFillStyle(colour);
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
