using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using UnityEngine;

namespace Foundry.Playtest
{
    /// <summary>
    /// Zero-dependency Unity MonoBehaviour bridge for Foundry Playtester (Player 0).
    /// Connects to FOUNDRY_PLAYTEST_URL when FOUNDRY_PLAYTEST=1 is set and dispatches
    /// handshake/reset/observe/act onto Unity's main thread.
    /// </summary>
    public class FoundryPlaytestBridge : MonoBehaviour
    {
        public string GameTitle = "Unity Game";
        public string RuntimeMode = "step_realtime";
        public bool SupportsSeed = true;

        /// <summary>Return JSON string for the Observation object after resetting.</summary>
        public Func<int?, string, string> OnResetJson;

        /// <summary>Return JSON string for the current Observation object.</summary>
        public Func<string, string> OnObserveJson;

        /// <summary>Execute action(name, rawParamsJson, stepMs) and return JSON string for {ok, observation, events}.</summary>
        public Func<string, string, int, string> OnActJson;

        private ClientWebSocket _ws;
        private CancellationTokenSource _cts;
        private readonly ConcurrentQueue<string> _incoming = new ConcurrentQueue<string>();

        private async void Start()
        {
            if (Environment.GetEnvironmentVariable("FOUNDRY_PLAYTEST") != "1") return;
            var url = Environment.GetEnvironmentVariable("FOUNDRY_PLAYTEST_URL");
            if (string.IsNullOrEmpty(url))
            {
                var port = Environment.GetEnvironmentVariable("FOUNDRY_PLAYTEST_PORT");
                if (string.IsNullOrEmpty(port)) return;
                url = $"ws://127.0.0.1:{port}";
            }

            DontDestroyOnLoad(gameObject);
            _cts = new CancellationTokenSource();
            _ws = new ClientWebSocket();
            try
            {
                await _ws.ConnectAsync(new Uri(url), _cts.Token);
                _ = Task.Run(ReceiveLoopAsync);
            }
            catch (Exception ex)
            {
                Debug.LogError($"[FoundryPlaytest] Failed to connect to {url}: {ex.Message}");
            }
        }

        private async Task ReceiveLoopAsync()
        {
            var buf = new byte[65536];
            while (_ws != null && _ws.State == WebSocketState.Open && !_cts.IsCancellationRequested)
            {
                var sb = new StringBuilder();
                WebSocketReceiveResult res;
                do
                {
                    res = await _ws.ReceiveAsync(new ArraySegment<byte>(buf), _cts.Token);
                    if (res.MessageType == WebSocketMessageType.Close) return;
                    sb.Append(Encoding.UTF8.GetString(buf, 0, res.Count));
                } while (!res.EndOfMessage);

                _incoming.Enqueue(sb.ToString());
            }
        }

        private void Update()
        {
            while (_incoming.TryDequeue(out var raw))
            {
                HandleRpcOnMainThread(raw);
            }
        }

        [Serializable]
        private class RpcEnvelope
        {
            public int id;
            public string method;
        }

        private void HandleRpcOnMainThread(string raw)
        {
            var env = JsonUtility.FromJson<RpcEnvelope>(raw);
            if (env == null || string.IsNullOrEmpty(env.method)) return;

            string resultJson;
            try
            {
                switch (env.method)
                {
                    case "handshake":
                        resultJson =
                            $"{{\"protocol_version\":\"1.0\",\"game_title\":\"{Escape(GameTitle)}\",\"runtime_mode\":\"{Escape(RuntimeMode)}\",\"supports_seed\":{(SupportsSeed ? "true" : "false")}}}";
                        break;
                    case "reset":
                    {
                        var obs = OnResetJson != null ? OnResetJson(null, "gameplay") : DefaultObservationJson();
                        resultJson = $"{{\"ok\":true,\"observation\":{obs},\"events\":[]}}";
                        break;
                    }
                    case "observe":
                    {
                        var obs = OnObserveJson != null ? OnObserveJson("summary") : DefaultObservationJson();
                        resultJson = $"{{\"ok\":true,\"observation\":{obs},\"events\":[]}}";
                        break;
                    }
                    case "act":
                    {
                        var action = ExtractStringField(raw, "action");
                        resultJson = OnActJson != null
                            ? OnActJson(action, raw, 250)
                            : $"{{\"ok\":true,\"observation\":{DefaultObservationJson()},\"events\":[]}}";
                        break;
                    }
                    default:
                        SendRaw($"{{\"id\":{env.id},\"error\":{{\"message\":\"Unknown method: {Escape(env.method)}\"}}}}");
                        return;
                }
                SendRaw($"{{\"id\":{env.id},\"result\":{resultJson}}}");
            }
            catch (Exception ex)
            {
                SendRaw($"{{\"id\":{env.id},\"error\":{{\"message\":\"{Escape(ex.Message)}\"}}}}");
            }
        }

        private async void SendRaw(string json)
        {
            if (_ws == null || _ws.State != WebSocketState.Open) return;
            var bytes = Encoding.UTF8.GetBytes(json);
            await _ws.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, _cts.Token);
        }

        private static string DefaultObservationJson()
        {
            return $"{{\"phase\":\"playing\",\"turn_or_tick\":{Time.frameCount},\"elapsed_s\":{Time.realtimeSinceStartup:F2},\"ui_text\":[],\"player\":{{}},\"world\":{{}},\"available_actions\":[],\"score_or_progress\":{{}}}}";
        }

        private static string ExtractStringField(string json, string key)
        {
            var token = $"\"{key}\":\"";
            var idx = json.IndexOf(token, StringComparison.Ordinal);
            if (idx < 0) return "";
            var start = idx + token.Length;
            var end = json.IndexOf('"', start);
            return end > start ? json.Substring(start, end - start) : "";
        }

        private static string Escape(string s) => (s ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"");

        private void OnDestroy()
        {
            try { _cts?.Cancel(); } catch { }
            try { _ws?.Dispose(); } catch { }
        }
    }
}
