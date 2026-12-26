using UnityEngine;

namespace Shushan3D
{
    /// <summary>
    /// 9:16 竖屏仙侠战斗 HUD：自带醒目右上角「× 退出」关闭按钮、全屏/窗口切换、Esc 快捷键退出、
    /// 九剑同屏入阵、六卷千关一键预览与全自动托管控制。
    /// </summary>
    public sealed class ShushanHud : MonoBehaviour
    {
        static readonly int[] PreviewFloors = { 1, 3, 50, 100, 225, 250, 400, 525, 825, 1000 };

        ShushanCampaignLoop loop;
        ShushanAudio sfx;
        string calloutText = "";
        float calloutUntil;
        bool showJumpBar;

        void Start()
        {
            loop = GetComponent<ShushanCampaignLoop>() ?? FindObjectOfType<ShushanCampaignLoop>();
            sfx = GetComponent<ShushanAudio>() ?? FindObjectOfType<ShushanAudio>();
            if (loop != null) loop.CalloutSpawned += OnCallout;
        }

        void OnDestroy()
        {
            if (loop != null) loop.CalloutSpawned -= OnCallout;
        }

        void Update()
        {
            if (Input.GetKeyDown(KeyCode.Escape)) QuitGame();
        }

        void OnCallout(string text)
        {
            calloutText = text;
            calloutUntil = Time.time + 0.95f;
        }

        static void QuitGame()
        {
#if UNITY_EDITOR
            UnityEditor.EditorApplication.isPlaying = false;
#else
            Application.Quit();
#endif
        }

        static void ToggleFullscreen()
        {
            if (Screen.fullScreen)
                Screen.SetResolution(540, 960, FullScreenMode.Windowed);
            else
                Screen.SetResolution(Screen.currentResolution.width, Screen.currentResolution.height, FullScreenMode.FullScreenWindow);
        }

        void OnGUI()
        {
            if (loop == null) return;
            float scale = Mathf.Clamp(Screen.width / 440f, 0.85f, 2.2f);
            GUI.matrix = Matrix4x4.Scale(new Vector3(scale, scale, 1f));
            float w = Screen.width / scale;
            float h = Screen.height / scale;

            // 右上角醒目窗口/关闭控制栏（永不遮挡、随时可关）
            GUI.contentColor = ShushanPalette.XuanPaper;
            GUI.backgroundColor = ShushanPalette.InkAbyss;
            if (GUI.Button(new Rect(w - 134, 12, 58, 34), Screen.fullScreen ? "窗口" : "全屏"))
                ToggleFullscreen();

            GUI.backgroundColor = ShushanPalette.CloseRed;
            if (GUI.Button(new Rect(w - 70, 12, 58, 34), "× 退出"))
                QuitGame();

            // 顶部目标、境界与防线状态
            GUI.backgroundColor = ShushanPalette.InkAbyss;
            GUI.contentColor = ShushanPalette.XuanPaper;
            GUILayout.BeginArea(new Rect(12, 12, Mathf.Max(220, w - 154), 114), GUI.skin.box);
            GUILayout.Label($"<b>第 {loop.CurrentFloor} / 1000 关 · {loop.RealmName} {loop.Level} 级 · {loop.ActiveAllies + 1} 剑</b>");
            GUILayout.Label($"<b>{loop.CurrentStageTitle}</b>");
            GUILayout.Label($"防线 {loop.DefenseHp}/100" + (loop.Shield > 0 ? $" · 金盾 {loop.Shield}" : "") +
                            $"  敌 {loop.EnemyHp}/{loop.EnemyMaxHp}");
            GUILayout.Label($"祭炼 {loop.Save.forge}/5 · 砂 {loop.Save.sand} · {loop.StatusText}");
            GUILayout.EndArea();

            // 快捷跳关抽屉（六卷千关一键预览）
            if (showJumpBar)
            {
                GUILayout.BeginArea(new Rect(12, 132, w - 24, 92), GUI.skin.box);
                GUILayout.Label("一键预览六卷具名关（按 Esc 也可随时退出）：");
                GUILayout.BeginHorizontal();
                for (int i = 0; i < 5; i++)
                {
                    int f = PreviewFloors[i];
                    if (GUILayout.Button("第" + f + "关", GUILayout.Height(28))) { loop.JumpToMilestone(f); showJumpBar = false; }
                }
                GUILayout.EndHorizontal();
                GUILayout.BeginHorizontal();
                for (int i = 5; i < PreviewFloors.Length; i++)
                {
                    int f = PreviewFloors[i];
                    if (GUILayout.Button("第" + f + "关", GUILayout.Height(28))) { loop.JumpToMilestone(f); showJumpBar = false; }
                }
                GUILayout.EndHorizontal();
                GUILayout.EndArea();
            }

            // 中央战字 / 敌招预警横幅
            var cue = loop.CurrentCue();
            if (cue.Active)
            {
                GUI.backgroundColor = ShushanPalette.CinnabarWarn;
                GUILayout.BeginArea(new Rect(w * 0.5f - 140, h * 0.58f, 280, 58), GUI.skin.box);
                GUILayout.Label($"<b>{cue.Title} · 发「{cue.Action}」</b>");
                GUILayout.Label($"预警进度 {Mathf.RoundToInt(cue.Progress * 100)}%");
                GUILayout.EndArea();
            }
            else if (Time.time < calloutUntil && !string.IsNullOrEmpty(calloutText))
            {
                GUI.backgroundColor = ShushanPalette.InkAbyss;
                GUI.contentColor = ShushanPalette.SwordGold;
                GUILayout.BeginArea(new Rect(w * 0.5f - 95, h * 0.34f, 190, 36), GUI.skin.box);
                GUILayout.Label($"<b>{calloutText}</b>");
                GUILayout.EndArea();
            }

            // 底部 9:16 触控操作区
            GUI.backgroundColor = ShushanPalette.InkAbyss;
            GUI.contentColor = ShushanPalette.XuanPaper;
            GUILayout.BeginArea(new Rect(12, h - 154, w - 24, 144));

            GUILayout.BeginHorizontal();
            if (loop.State == RunState.Fight || loop.State == RunState.Trial)
            {
                if (GUILayout.Button("护法（金光护体）", GUILayout.Height(44))) loop.CastGuard();
                if (loop.State == RunState.Fight && GUILayout.Button("集火（万剑合击）", GUILayout.Height(44))) loop.CastFocus();
            }
            else
            {
                string primary = loop.State == RunState.Failed ? "重新整队"
                    : loop.State == RunState.Won ? "收剑前行"
                    : "御剑开战";
                if (GUILayout.Button(primary, GUILayout.Height(44))) loop.StartOrAdvance();
            }
            GUILayout.EndHorizontal();

            GUILayout.Space(4);
            GUILayout.BeginHorizontal();
            if (GUILayout.Button("+1 道友入阵", GUILayout.Height(40))) loop.JoinAlly();
            if (GUILayout.Button("九剑满阵", GUILayout.Height(40))) loop.FillAllies();
            if (GUILayout.Button(showJumpBar ? "收起跳关" : "六卷预览", GUILayout.Height(40))) showJumpBar = !showJumpBar;
            GUILayout.EndHorizontal();

            GUILayout.Space(4);
            GUILayout.BeginHorizontal();
            if (GUILayout.Button(loop.Save.fullAuto ? "全自动：开" : "手动推进", GUILayout.Height(40))) loop.ToggleFullAuto();
            if (GUILayout.Button((sfx != null && sfx.Muted) ? "音效：关" : "音效：开", GUILayout.Height(40))) sfx?.ToggleMute();
            if (GUILayout.Button("重开本关", GUILayout.Height(40))) loop.PrepareFloor(loop.CurrentFloor);
            GUILayout.EndHorizontal();

            GUILayout.EndArea();
        }
    }
}
