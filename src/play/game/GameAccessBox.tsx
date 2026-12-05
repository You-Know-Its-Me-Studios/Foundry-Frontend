import { useEffect, useState } from "react";
import { useApp } from "../../app/state";
import { playApi, type PlayGamePage as GamePageData, type PlayPassOffer } from "../api";
import { usePlayMe } from "../PlayApp";
import { AccessActionView } from "../public-view";
import { BuyPanel } from "../purchase";
import { useSignIn } from "../sign-in";
import { usePlayMobileScreen } from "../surface";

/** The game page's play and buy controls for the signed-in or guest viewer (AccessActionView). */
export function AccessActionBox({
  data,
  isPreview,
  inviteCode,
  roomFullNotice,
  purchasePending,
  buying,
  setBuying,
  onLaunch,
  onInlineLaunch,
  busy,
}: {
  data: GamePageData;
  isPreview: boolean;
  inviteCode: string | null;
  roomFullNotice: boolean;
  purchasePending: boolean;
  buying: boolean;
  setBuying: (value: boolean) => void;
  onLaunch: (mode: "game" | "demo", withRoom?: boolean) => void;
  onInlineLaunch: (mode: "game" | "demo") => void;
  busy: boolean;
}) {
  const { account } = useApp(),
    signIn = useSignIn(),
    { me } = usePlayMe();
  const mobileScreen = usePlayMobileScreen();
  const [passOffer, setPassOffer] = useState<PlayPassOffer | null>(null);
  const { game, viewer } = data;
  const paid = game.price > 0;
  const owned = viewer.owned || viewer.manager;
  const freeMeter = me?.meter;
  const freeExhausted = !paid && !owned && Boolean(freeMeter && !freeMeter.pass && freeMeter.free.remaining <= 0);

  useEffect(() => {
    if (!freeExhausted) return;
    let alive = true;
    playApi.pass().then(
      res => alive && setPassOffer(res.offer),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [freeExhausted]);

  return (
    <AccessActionView
      data={data}
      identityVerified={!!account?.identityVerified}
      me={me}
      mobileScreen={mobileScreen}
      passOffer={passOffer}
      isPreview={isPreview}
      inviteCode={inviteCode}
      roomFullNotice={roomFullNotice}
      purchasePending={purchasePending}
      buying={buying}
      busy={busy}
      buyPanel={<BuyPanel slug={game.slug} gameTitle={game.title} onClose={() => setBuying(false)} />}
      onBuy={() => (account ? setBuying(true) : signIn())}
      onSignIn={signIn}
      onLaunch={onLaunch}
      onInlineLaunch={onInlineLaunch}
    />
  );
}
