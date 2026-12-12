using System;
using System.Runtime.InteropServices;
using UnityEngine;

namespace GlintSdk
{
    /// <summary>
    /// Official Glint Unity WebGL wrapper. Attach to a persistent GameObject (e.g. "Glint").
    /// Automatically enforces Glint's host Pause/Resume and Master Mute contracts.
    /// </summary>
    public class Glint : MonoBehaviour
    {
        public static Glint Instance { get; private set; }

        public event Action<string> OnReady;
        public event Action<string> OnPause;
        public event Action OnResume;
        public event Action<bool> OnMuteChanged;
        public event Action<string> OnSaveLoadedJson;
        public event Action<string> OnRoomJoinedJson;
        public event Action<string> OnRoomMessageJson;
        public event Action<string> OnHostChangedJson;

        public bool IsMuted { get; private set; }

#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] private static extern void Glint_Init(string goName);
        [DllImport("__Internal")] private static extern void Glint_LoadingProgress(float progress);
        [DllImport("__Internal")] private static extern void Glint_Ready();
        [DllImport("__Internal")] private static extern void Glint_GameplayStart();
        [DllImport("__Internal")] private static extern void Glint_GameplayStop();
        [DllImport("__Internal")] private static extern void Glint_Save(string slot, string json);
        [DllImport("__Internal")] private static extern void Glint_Load(string goName, string slot);
        [DllImport("__Internal")] private static extern void Glint_UnlockAchievement(string key);
        [DllImport("__Internal")] private static extern void Glint_SubmitScore(string board, double score);
        [DllImport("__Internal")] private static extern void Glint_CreateRoom(string goName, string mode, int maxPlayers);
        [DllImport("__Internal")] private static extern void Glint_JoinRoom(string goName, string code, int asSpectator);
        [DllImport("__Internal")] private static extern void Glint_SendRoomMessage(string target, string type, string json);
        [DllImport("__Internal")] private static extern void Glint_OpenInviteDialog();
#endif

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            DontDestroyOnLoad(gameObject);
#if UNITY_WEBGL && !UNITY_EDITOR
            Glint_Init(gameObject.name);
#else
            OnReady?.Invoke("{\"player\":{\"isSignedIn\":false,\"id\":\"fp_editor\",\"displayName\":\"Editor\"},\"muted\":false}");
#endif
        }

        public void ReportProgress(float progress)
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            Glint_LoadingProgress(Mathf.Clamp01(progress));
#endif
        }

        public void Ready()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            Glint_Ready();
#endif
        }

        public void GameplayStart()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            Glint_GameplayStart();
#endif
        }

        public void GameplayStop()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            Glint_GameplayStop();
#endif
        }

        public void SaveJson(string slot, string json)
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            Glint_Save(slot, json);
#endif
        }

        public void LoadSlot(string slot)
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            Glint_Load(gameObject.name, slot);
#else
            OnSaveLoadedJson?.Invoke("{\"slot\":\"" + slot + "\",\"data\":null}");
#endif
        }

        public void UnlockAchievement(string key)
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            Glint_UnlockAchievement(key);
#endif
        }

        public void SubmitScore(string boardKey, double score)
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            Glint_SubmitScore(boardKey, score);
#endif
        }

        public void CreateRoom(string mode = "default", int maxPlayers = 8)
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            Glint_CreateRoom(gameObject.name, mode, maxPlayers);
#endif
        }

        public void JoinRoom(string code, bool asSpectator = false)
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            Glint_JoinRoom(gameObject.name, code, asSpectator ? 1 : 0);
#endif
        }

        public void SendRoomMessage(string target, string type, string jsonPayload)
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            Glint_SendRoomMessage(target, type, jsonPayload);
#endif
        }

        public void OpenInviteDialog()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            Glint_OpenInviteDialog();
#endif
        }

        // Callbacks invoked by Glint.jslib via SendMessage
        private void OnSdkInitialized(string json)
        {
            if (json.Contains("\"muted\":true"))
            {
                IsMuted = true;
                AudioListener.pause = true;
            }
            OnReady?.Invoke(json);
        }

        private void OnHostPause(string reason)
        {
            Time.timeScale = 0f;
            AudioListener.pause = true;
            OnPause?.Invoke(reason);
        }

        private void OnHostResume(string _)
        {
            Time.timeScale = 1f;
            AudioListener.pause = IsMuted;
            OnResume?.Invoke();
        }

        private void OnHostMuteChange(string val)
        {
            IsMuted = val == "1";
            AudioListener.pause = IsMuted;
            OnMuteChanged?.Invoke(IsMuted);
        }

        private void OnSaveLoaded(string json) => OnSaveLoadedJson?.Invoke(json);
        private void OnRoomJoined(string json) => OnRoomJoinedJson?.Invoke(json);
        private void OnRoomMessage(string json) => OnRoomMessageJson?.Invoke(json);
        private void OnHostChanged(string json) => OnHostChangedJson?.Invoke(json);
    }
}
