import Phaser from "phaser";
import { FoundryPlay } from "@foundry-play/sdk";

async function start() {
  const sdk = await FoundryPlay.init();
  sdk.lifecycle.loadingProgress(0.25);

  class MainScene extends Phaser.Scene {
    private player!: Phaser.GameObjects.Arc;
    private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

    create() {
      this.sound.mute = sdk.system.isMuted();
      this.player = this.add.circle(400, 225, 20, 0xc6ff2e);
      this.cursors = this.input.keyboard!.createCursorKeys();
      this.add.text(16, 16, `Welcome, ${sdk.player.get().displayName}`, { color: "#f3f2ff", fontFamily: "system-ui" });
      sdk.lifecycle.loadingProgress(1);
      sdk.lifecycle.ready();
      sdk.lifecycle.gameplayStart();
    }

    update(_t: number, delta: number) {
      const speed = 0.28 * delta;
      if (this.cursors.left.isDown) this.player.x -= speed;
      if (this.cursors.right.isDown) this.player.x += speed;
      if (this.cursors.up.isDown) this.player.y -= speed;
      if (this.cursors.down.isDown) this.player.y += speed;
    }
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "app",
    backgroundColor: "#0b0a1a",
    scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH, width: "100%", height: "100%" },
    scene: [MainScene],
  });

  sdk.lifecycle.onPause(() => {
    game.loop.sleep();
    game.sound.mute = true;
    void sdk.saves.flush();
  });
  sdk.lifecycle.onResume(() => {
    game.sound.mute = sdk.system.isMuted();
    game.loop.wake();
  });
  sdk.system.onMuteChange(muted => {
    game.sound.mute = muted;
  });
}

void start();
