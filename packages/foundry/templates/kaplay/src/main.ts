import kaplay from "kaplay";
import { Glint } from "@foundry-ykims/foundry/glint";

async function start() {
  const sdk = await Glint.init();
  const k = kaplay({
    background: [20, 24, 24],
    pixelDensity: Math.min(2, sdk.system.getHints().maxDpr),
  });

  k.setVolume(sdk.system.isMuted() ? 0 : 1);
  sdk.system.onMuteChange(muted => k.setVolume(muted ? 0 : 1));
  sdk.lifecycle.onPause(() => {
    k.debug.paused = true;
    k.setVolume(0);
    void sdk.saves.flush();
  });
  sdk.lifecycle.onResume(() => {
    k.debug.paused = false;
    k.setVolume(sdk.system.isMuted() ? 0 : 1);
  });

  const player = k.add([k.rect(36, 36), k.pos(k.width() / 2, k.height() / 2), k.color(252, 200, 0), k.anchor("center")]);
  k.onKeyDown("left", () => player.move(-260, 0));
  k.onKeyDown("right", () => player.move(260, 0));
  k.onKeyDown("up", () => player.move(0, -260));
  k.onKeyDown("down", () => player.move(0, 260));

  sdk.lifecycle.ready();
  sdk.lifecycle.gameplayStart();
}

void start();
