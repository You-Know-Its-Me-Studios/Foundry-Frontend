mergeInto(LibraryManager.library, {
  FoundryPlay_Init: function (goNamePtr) {
    var goName = UTF8ToString(goNamePtr);
    if (!window.FoundryPlay) {
      SendMessage(goName, "OnSdkInitialized", JSON.stringify({ player: { isSignedIn: false, id: "fp_unity", displayName: "Player" }, muted: false, pendingInviteCode: "" }));
      return;
    }
    window.FoundryPlay.init().then(function (sdk) {
      window.__fpUnitySdk = sdk;
      sdk.lifecycle.onPause(function (reason) {
        SendMessage(goName, "OnHostPause", String(reason || "tab_hidden"));
      });
      sdk.lifecycle.onResume(function () {
        SendMessage(goName, "OnHostResume", "");
      });
      sdk.system.onMuteChange(function (muted) {
        SendMessage(goName, "OnHostMuteChange", muted ? "1" : "0");
      });
      SendMessage(
        goName,
        "OnSdkInitialized",
        JSON.stringify({
          player: sdk.player.get(),
          muted: sdk.system.isMuted(),
          pendingInviteCode: sdk.multiplayer.getPendingInviteCode() || "",
        })
      );
    });
  },
  FoundryPlay_LoadingProgress: function (progress) {
    if (window.__fpUnitySdk) window.__fpUnitySdk.lifecycle.loadingProgress(progress);
  },
  FoundryPlay_Ready: function () {
    if (window.__fpUnitySdk) window.__fpUnitySdk.lifecycle.ready();
  },
  FoundryPlay_GameplayStart: function () {
    if (window.__fpUnitySdk) window.__fpUnitySdk.lifecycle.gameplayStart();
  },
  FoundryPlay_GameplayStop: function () {
    if (window.__fpUnitySdk) window.__fpUnitySdk.lifecycle.gameplayStop();
  },
  FoundryPlay_Save: function (slotPtr, jsonPtr) {
    if (!window.__fpUnitySdk) return;
    try {
      window.__fpUnitySdk.saves.save(UTF8ToString(slotPtr), JSON.parse(UTF8ToString(jsonPtr)));
    } catch (e) {}
  },
  FoundryPlay_Load: function (goNamePtr, slotPtr) {
    var goName = UTF8ToString(goNamePtr);
    var slot = UTF8ToString(slotPtr);
    if (!window.__fpUnitySdk) {
      SendMessage(goName, "OnSaveLoaded", JSON.stringify({ slot: slot, data: null }));
      return;
    }
    window.__fpUnitySdk.saves.load(slot).then(function (res) {
      SendMessage(goName, "OnSaveLoaded", JSON.stringify({ slot: slot, data: res ? res.data : null }));
    });
  },
  FoundryPlay_UnlockAchievement: function (keyPtr) {
    if (window.__fpUnitySdk) window.__fpUnitySdk.achievements.unlock(UTF8ToString(keyPtr));
  },
  FoundryPlay_SubmitScore: function (boardPtr, score) {
    if (window.__fpUnitySdk) window.__fpUnitySdk.leaderboards.submit(UTF8ToString(boardPtr), score);
  },
  FoundryPlay_CreateRoom: function (goNamePtr, modePtr, maxPlayers) {
    var goName = UTF8ToString(goNamePtr);
    if (!window.__fpUnitySdk) return;
    window.__fpUnitySdk.multiplayer
      .createRoom({ mode: UTF8ToString(modePtr), maxPlayers: maxPlayers })
      .then(function (room) {
        window.__fpUnityRoom = room;
        room.onMessage(function (from, type, payload) {
          SendMessage(goName, "OnRoomMessage", JSON.stringify({ from: from, type: type, payload: payload }));
        });
        room.onHostChange(function (hostId, isSelfHost) {
          SendMessage(goName, "OnHostChanged", JSON.stringify({ hostId: hostId, isSelfHost: isSelfHost }));
        });
        SendMessage(goName, "OnRoomJoined", JSON.stringify({ id: room.id, code: room.code, selfId: room.selfId, hostId: room.hostId, isHost: room.isHost }));
      });
  },
  FoundryPlay_JoinRoom: function (goNamePtr, codePtr, asSpectator) {
    var goName = UTF8ToString(goNamePtr);
    if (!window.__fpUnitySdk) return;
    window.__fpUnitySdk.multiplayer
      .joinRoom(UTF8ToString(codePtr), { asSpectator: !!asSpectator })
      .then(function (room) {
        window.__fpUnityRoom = room;
        room.onMessage(function (from, type, payload) {
          SendMessage(goName, "OnRoomMessage", JSON.stringify({ from: from, type: type, payload: payload }));
        });
        room.onHostChange(function (hostId, isSelfHost) {
          SendMessage(goName, "OnHostChanged", JSON.stringify({ hostId: hostId, isSelfHost: isSelfHost }));
        });
        SendMessage(goName, "OnRoomJoined", JSON.stringify({ id: room.id, code: room.code, selfId: room.selfId, hostId: room.hostId, isHost: room.isHost }));
      });
  },
  FoundryPlay_SendRoomMessage: function (targetPtr, typePtr, jsonPtr) {
    if (!window.__fpUnityRoom) return;
    try {
      window.__fpUnityRoom.send(UTF8ToString(targetPtr), UTF8ToString(typePtr), JSON.parse(UTF8ToString(jsonPtr)));
    } catch (e) {}
  },
  FoundryPlay_OpenInviteDialog: function () {
    if (window.__fpUnitySdk) window.__fpUnitySdk.multiplayer.openInviteDialog();
  },
});
