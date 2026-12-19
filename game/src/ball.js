// The art is a 16px circle drawn at double size.
const RADIUS = 16;

// Where the ball starts below its anchor, and the spring's natural length.
// With gravity it drops in and settles against the anchor (32px radius).
// Without it, it starts at rest, floating just clear of the anchor.
const START_WITH_GRAVITY = 100;
const SPRING_LENGTH = 40;
const FLOAT_LENGTH = 56;

export default class Ball {
    // `preview: true` is the editor's ball: drawn on its spring but inert. It
    // cannot be dragged or thrown, and no mouse spring is added, so clicking on
    // it while building does nothing but the usual place/delete.
    constructor (scene, x, y, { preview = false, gravity = true } = {}) {
        this.preview = preview;
        this.x = x;
        this.y = y;
        this.scene = scene;
        this.limitX = x;
        this.limitY = y;
        this.body1 = this.scene.matter.add.circle(x, this.limitY, 32, { isStatic: true });

        this.fireball = this.scene.matter.add.sprite(x, y + (gravity ? START_WITH_GRAVITY : FLOAT_LENGTH), "fireball")
        this.fireball.setScale(2)
        // Without this the body is a rectangle the size of the sprite, and the
        // ball bounces off its corners. The order matters: setCircle() replaces
        // the body, so it must come after setScale() (which would scale it
        // again) and before setBounce() (which it would reset).
        this.fireball.setCircle(RADIUS)
        this.fireball.setBounce(1)
        // Stated explicitly rather than relied on: Matter only picks
        // render.type 'spring' (the coil, instead of a straight line) because
        // this stiffness is below 0.9. Raising the stiffness would silently
        // turn the coil into a line. `visible` is what the renderer checks
        // before drawing anything at all.
        this.spring = this.scene.matter.add.spring(this.body1, this.fireball, gravity ? SPRING_LENGTH : FLOAT_LENGTH, 0.01, {
            render: { visible: true, type: 'spring', anchors: true }
        });
        this.springSprite = scene.add.sprite((this.body1.x + this.fireball.x) / 2, (this.body1.y + this.fireball.y) / 2, "rotator");

        if (preview) {
            // Pinned where it hangs at rest: with no way to fire it, there is
            // nothing for gravity or the spring to do but bounce it around.
            this.fireball.setStatic(true);
        } else {
            this.mouseSpring = this.scene.matter.add.mouseSpring();
        }

        this.readyToFire = false;
        this.firing = false;
        this.dead = false;
        this.scene.events.on("update", this.update, this);
        this.showSpring = false;
        this.scene.time.delayedCall(100, () => {this.showSpring = true}, null, this)
        this.init();
        if (!preview) this.setDrag()
    }

    setDrag() {
        this.scene.input.mouse.disableContextMenu();


        this.fireball.setInteractive();
        this.scene.input.setDraggable(this.fireball);

        this.dragging = false;

        this.fire = false;

        this.fireball.on('pointerdown', function (pointer) {
            //console.log("Pointer down")
        }, this);

        this.scene.input.on('pointermove', function (pointer) {
            //console.log("Pointer move")
        }, this);

        this.scene.input.on('pointerup', function (pointer) {
            //console.log("Pointer up")
        }, this);

        this.fireball.on('pointerout', function () {
            //console.log("Pointer out")
        }, this);

        this.scene.input.on('dragstart', function (pointer, gameObject) {
            //console.log("Drag start")
        });

        this.scene.input.on('drag', function (pointer, gameObject, dragX, dragY) {
            this.dragging = true;
            //console.log("Drag")

        }.bind(this));

        this.scene.input.on('dragend', function (pointer, gameObject) {
            this.dragging = false;
            this.fire = true
            console.log("Drag end: FIRE!!")
        }.bind(this));
    }

    init () {
        console.log("Ball init")
    }

    update () {
        if (this.dead || this.scene?.gameOver) return;
        if (this.preview) {
            this.renderSpring();
            return;
        }
        if (this.scene.pointer.isDown) {
            if (this.scene.pointer.leftButtonDown() && this.isDragging) {
                this.readyToFire = true;
            }
        } else if (this.fire) {
            this.fire = false;
            this.readyToFire = false;
            console.log("Filre! : ", this.fireball?.position, this.fireball)
            //this.fireball.setScale(1)
            this.firing = true;
            this.scene.playAudio("fire")
            this.scene.matter.world.remove(this.body1)
            // Stop drawing the spring: the constraint object still exists after
            // it leaves the world, so the coil would trail the flying ball.
            this.showSpring = false;
            if (this.graphics) {
                this.graphics.destroy();
                this.graphics = null;
            }
            this.scene.time.delayedCall(100, () => {this.scene.matter.world.remove(this.spring)}, null, this)
            this.scene.time.delayedCall(3000, () => {
                this.scene.restartScene()
            }, null, this)
        }

        this.renderSpring();
    }

    // Draws the spring between the anchor and the ball. This lives in the
    // update loop because the constraint renderer paints a static picture of
    // wherever the two bodies are right now.
    //
    // This was previously called renderDebug() and its only call site was
    // commented out, so the spring was never visible in any stage. It also held
    // a "pulled further than 220px and you die" rule that could never fire:
    // springLength() returns undefined unless fireball.ready is set, and
    // nothing ever sets it. That rule is deliberately NOT reinstated here —
    // turning it on would change how the game plays, which is a separate call.
    renderSpring() {
        if (!this.showSpring) return;

        if (!this.graphics) {
            // Above the tilemap: created after the layers, so last in the
            // display list.
            this.graphics = this.scene.add.graphics();
        }

        this.graphics.clear();
        this.scene.matter.world.renderConstraint(
            this.spring, this.graphics, 0xffffff, 1, 2, 4, 0xffffff, 3
        );
      }

      springLength () {
        if (this.fireball?.ready) {
            //console.log("Spring length: ", Phaser.Math.Distance.Between(this.fireball.x, this.fireball.y, this.limitX, this.limitY))
            return Phaser.Math.Distance.Between(this.fireball.x, this.fireball.y, this.limitX, this.limitY);
        }
    }
    death () {
        this.fireball.visible = false;
        this.dead = true;
    }

    destroy () {
        this.dead= true
        this.scene.matter.world.remove(this.spring);
        this.graphics?.destroy();
        this.springSprite.destroy();
        if (this.mouseSpring) this.scene.matter.world.remove(this.mouseSpring.constraint);
        this.scene.matter.world.remove(this.body1)
        this?.fireball.destroy()
    }
}

