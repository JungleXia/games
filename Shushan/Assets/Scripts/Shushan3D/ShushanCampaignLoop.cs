using System;
using UnityEngine;

namespace Shushan3D
{
    public enum RunState { Ready, Trial, Fight, Won, Failed }

    [Serializable]
    public class CultivatorSave
    {
        public int completedFloors;
        public int xp;
        public int realm;
        public int forge;
        public int sand;
        public int pills = 1;
        public bool thunderSeal;
        public bool fullAuto = true;
    }

    public struct CombatCue
    {
        public bool Active;
        public string Action;
        public string Title;
        public float Progress;
    }

    /// <summary>
    /// 千关主线核心状态机（支持全自动推关、九剑同屏入阵、八大地域切换、渡劫与本地存档）。
    /// </summary>
    public sealed class ShushanCampaignLoop : MonoBehaviour
    {
        static readonly string[] Realms = { "炼气", "筑基", "结丹", "元婴", "化神", "炼虚", "合体", "大乘" };
        static readonly int[] Gates = { 1, 26, 100, 225, 400, 501, 701, 801 };
        const string SaveKey = "shushan3d.save.v1";

        public RunState State { get; private set; } = RunState.Ready;
        public CultivatorSave Save { get; private set; } = new CultivatorSave();

        public int CurrentFloor { get; private set; } = 1;
        public int ActiveAllies { get; private set; } = 2; // 默认自带 2 位助阵道友（可扩至 8 位共 9 剑同屏）
        public int DefenseHp { get; private set; } = 100;
        public int Shield { get; private set; }
        public int EnemyHp { get; private set; }
        public int EnemyMaxHp { get; private set; }
        public float WarningRemaining { get; private set; }
        public float FocusUntil { get; private set; }
        public float BattleTime { get; private set; }
        public int TrialStrikes { get; private set; }
        public int TrialBeats { get; private set; }
        public float TrialClock { get; private set; }
        public bool TrialGuarded { get; private set; }
        public string StatusText { get; private set; } = "御剑入山，准备开战";
        public bool IsBossFloor => CurrentFloor == 3 || CurrentFloor % 25 == 0;
        public int CurrentRegionIndex => (CurrentFloor >= 76 && CurrentFloor <= 100) ? 2 : RequiredRealmFor(CurrentFloor);
        public string RealmName => Realms[Mathf.Clamp(Save.realm, 0, Realms.Length - 1)];
        public string CurrentStageTitle => ShushanArtBook.BossTitleFor(CurrentFloor, CurrentRegionIndex);

        public event Action<RunState> StateChanged;
        public event Action<int> FloorChanged;
        public event Action<int, bool> SwordFired; // seatIndex, focused
        public event Action<bool, int> ImpactTriggered; // countered, damage
        public event Action<string> CalloutSpawned;

        ShushanAudio sfx;
        float nextStrikeAt;
        float nextSlamAt;
        float guardCdUntil;
        float focusCdUntil;
        float autoTimer;
        float autoCmdAt;

        void Awake()
        {
            sfx = GetComponent<ShushanAudio>();
            LoadSave();
            PrepareFloor(Mathf.Clamp(Save.completedFloors + 1, 1, 1000));
        }

        public void LoadSave()
        {
            var raw = PlayerPrefs.GetString(SaveKey, "");
            if (!string.IsNullOrEmpty(raw))
            {
                try { Save = JsonUtility.FromJson<CultivatorSave>(raw) ?? new CultivatorSave(); }
                catch { Save = new CultivatorSave(); }
            }
        }

        public void PersistSave()
        {
            PlayerPrefs.SetString(SaveKey, JsonUtility.ToJson(Save));
            PlayerPrefs.Save();
        }

        public int Level => Mathf.Min(32, 1 + Mathf.FloorToInt(Mathf.Sqrt(Save.xp / 30f)));
        public int AttackPower => Mathf.RoundToInt((10 + (Level - 1) * 2 + Save.forge * 2) * (1f + 0.14f * Save.realm));
        public int WardPower => 22 + Save.realm * 6 + Save.forge * 2;

        public int RequiredRealmFor(int floor)
        {
            int r = 0;
            for (int i = 0; i < Gates.Length; i++) if (floor >= Gates[i]) r = i;
            return r;
        }

        bool NeedsTrial(int floor)
        {
            if (floor >= 3 && !Save.thunderSeal) return true;
            return Save.realm < RequiredRealmFor(floor);
        }

        public void JoinAlly()
        {
            if (ActiveAllies < 8)
            {
                ActiveAllies++;
                sfx?.PlayFocus();
                CalloutSpawned?.Invoke($"道友入阵 · {ActiveAllies + 1}剑齐发");
                StatusText = $"当前同屏 {ActiveAllies + 1} 剑御空结阵";
            }
        }

        public void FillAllies()
        {
            ActiveAllies = 8;
            sfx?.PlayFocus();
            CalloutSpawned?.Invoke("九剑满阵 · 万剑仙劫!");
            StatusText = "八剑位满席，领剑人率九剑齐发";
        }

        public void JumpToMilestone(int floor)
        {
            floor = Mathf.Clamp(floor, 1, 1000);
            int reqRealm = RequiredRealmFor(floor);
            if (floor >= 3) Save.thunderSeal = true;
            if (Save.realm < reqRealm) Save.realm = reqRealm;
            Save.xp = Mathf.Max(Save.xp, floor * 25);
            PersistSave();
            PrepareFloor(floor);
            StartOrAdvance();
        }

        public void PrepareFloor(int floor)
        {
            CurrentFloor = Mathf.Clamp(floor, 1, 1000);
            DefenseHp = 100;
            Shield = 0;
            BattleTime = 0f;
            WarningRemaining = 0f;
            FocusUntil = 0f;
            guardCdUntil = 0f;
            focusCdUntil = 0f;
            autoTimer = 1.1f;

            int reqRealm = RequiredRealmFor(CurrentFloor);
            EnemyMaxHp = CurrentFloor <= 3
                ? new[] { 48, 60, 210 }[CurrentFloor - 1]
                : Mathf.RoundToInt((36 + CurrentFloor * 2.8f) * (IsBossFloor ? 3.2f : 1.0f) * (1f + 0.14f * reqRealm));
            EnemyHp = EnemyMaxHp;

            StatusText = NeedsTrial(CurrentFloor)
                ? $"第 {CurrentFloor} 关需先渡天劫"
                : $"{CurrentStageTitle} · 剑阵就绪";
            FloorChanged?.Invoke(CurrentFloor);
            SetState(RunState.Ready);
        }

        public void StartOrAdvance()
        {
            if (State == RunState.Failed)
            {
                PrepareFloor(CurrentFloor);
                return;
            }
            if (State == RunState.Won)
            {
                PrepareFloor(Mathf.Min(1000, CurrentFloor + 1));
                return;
            }
            if (State != RunState.Ready) return;

            if (NeedsTrial(CurrentFloor))
            {
                TrialStrikes = 0;
                TrialBeats = !Save.thunderSeal ? 3 : Mathf.Min(9, 3 + Save.realm);
                TrialClock = 2.0f;
                TrialGuarded = false;
                StatusText = $"天劫降临 · 共 {TrialBeats} 重，落雷前 1 秒按「护法」";
                SetState(RunState.Trial);
                return;
            }

            BattleTime = 0f;
            nextStrikeAt = 0.55f;
            nextSlamAt = 3.0f;
            StatusText = $"{CurrentStageTitle} · 开战！";
            SetState(RunState.Fight);
        }

        public void ToggleFullAuto()
        {
            Save.fullAuto = !Save.fullAuto;
            PersistSave();
        }

        public string CastGuard()
        {
            if (State == RunState.Trial)
            {
                if (TrialClock <= 1.05f)
                {
                    TrialGuarded = true;
                    sfx?.PlayGuard();
                    CalloutSpawned?.Invoke("金光护体");
                    StatusText = $"已护住第 {TrialStrikes + 1} 重天雷";
                    return StatusText;
                }
                return "天雷未落，余 1 秒时护法";
            }
            if (State != RunState.Fight) return "开战后可施招";
            if (BattleTime < guardCdUntil) return "护法调息中";

            guardCdUntil = BattleTime + 3.4f;
            Shield = Mathf.Max(Shield, WardPower);
            sfx?.PlayGuard();
            CalloutSpawned?.Invoke("金光护体");
            if (WarningRemaining > 0f)
            {
                WarningRemaining = 0f;
                nextSlamAt = BattleTime + 4.4f;
                sfx?.PlayCounter();
                ImpactTriggered?.Invoke(true, 0);
                CalloutSpawned?.Invoke("破招!");
                StatusText = "护法化开敌招 · 金光护体";
                return StatusText;
            }
            StatusText = $"金光护体 · 护盾 {Shield}";
            return StatusText;
        }

        public string CastFocus()
        {
            if (State != RunState.Fight) return "开战后可施招";
            if (BattleTime < focusCdUntil) return "集火调息中";

            focusCdUntil = BattleTime + 2.8f;
            FocusUntil = BattleTime + 2.5f;
            sfx?.PlayFocus();
            CalloutSpawned?.Invoke("御剑集火!");
            StatusText = "众剑齐出 · 集火威力大增";
            return StatusText;
        }

        public CombatCue CurrentCue()
        {
            if (State == RunState.Trial && !TrialGuarded && TrialClock <= 1.05f)
            {
                return new CombatCue
                {
                    Active = true,
                    Action = "护法",
                    Title = $"第 {TrialStrikes + 1}/{TrialBeats} 重天雷",
                    Progress = Mathf.Clamp01(1f - TrialClock)
                };
            }
            if (State == RunState.Fight && WarningRemaining > 0f)
            {
                return new CombatCue
                {
                    Active = true,
                    Action = "护法",
                    Title = IsBossFloor ? "妖王杀招预警" : "妖群扑阵预警",
                    Progress = Mathf.Clamp01(1f - WarningRemaining / 1.6f)
                };
            }
            return default;
        }

        void Update()
        {
            float dt = Mathf.Min(0.08f, Time.deltaTime);

            if (Save.fullAuto)
            {
                if (State == RunState.Ready || State == RunState.Won || State == RunState.Failed)
                {
                    autoTimer -= dt;
                    if (autoTimer <= 0f) StartOrAdvance();
                }
                else if (Time.time >= autoCmdAt)
                {
                    var cue = CurrentCue();
                    if (cue.Active && cue.Action == "护法")
                    {
                        CastGuard();
                        autoCmdAt = Time.time + 0.25f;
                    }
                    else if (State == RunState.Fight && BattleTime >= focusCdUntil && BattleTime >= FocusUntil)
                    {
                        CastFocus();
                        autoCmdAt = Time.time + 0.25f;
                    }
                }
            }

            if (State == RunState.Trial)
            {
                BattleTime += dt;
                TrialClock -= dt;
                if (TrialClock <= 0f)
                {
                    if (!TrialGuarded)
                    {
                        sfx?.PlayHit();
                        ImpactTriggered?.Invoke(false, 100);
                        StatusText = $"第 {TrialStrikes + 1} 重渡劫中断 · 自动整队";
                        autoTimer = 1.6f;
                        SetState(RunState.Failed);
                        return;
                    }
                    TrialStrikes++;
                    TrialGuarded = false;
                    TrialClock = 2.0f;
                    sfx?.PlayCounter();
                    ImpactTriggered?.Invoke(true, 0);
                    if (TrialStrikes >= TrialBeats)
                    {
                        if (!Save.thunderSeal) Save.thunderSeal = true;
                        else Save.realm = Mathf.Min(Realms.Length - 1, Save.realm + 1);
                        PersistSave();
                        sfx?.PlayLoot();
                        CalloutSpawned?.Invoke("渡劫飞升!");
                        PrepareFloor(CurrentFloor);
                    }
                }
                return;
            }

            if (State != RunState.Fight) return;

            BattleTime += dt;

            if (BattleTime >= nextSlamAt - 1.6f)
            {
                WarningRemaining = Mathf.Max(0.01f, nextSlamAt - BattleTime);
                if (BattleTime >= nextSlamAt)
                {
                    WarningRemaining = 0f;
                    nextSlamAt = BattleTime + 4.6f;
                    int rawDmg = IsBossFloor ? 24 : 16;
                    int absorbed = Mathf.Min(Shield, rawDmg);
                    Shield -= absorbed;
                    int hpLost = rawDmg - absorbed;
                    DefenseHp = Mathf.Max(0, DefenseHp - hpLost);
                    sfx?.PlayHit();
                    ImpactTriggered?.Invoke(false, hpLost);
                    StatusText = hpLost > 0 ? $"防线受击 -{hpLost}" : "金光护体挡住敌招";
                    if (DefenseHp <= 0)
                    {
                        autoTimer = 1.6f;
                        StatusText = "防线失守 · 自动原关重试";
                        SetState(RunState.Failed);
                        return;
                    }
                }
            }

            if (BattleTime >= nextStrikeAt)
            {
                bool focused = BattleTime < FocusUntil;
                nextStrikeAt = BattleTime + (focused ? 0.56f : 0.85f);
                int totalSeats = 1 + ActiveAllies;
                int totalDmg = 0;
                for (int seat = 0; seat < totalSeats; seat++)
                {
                    float seatScale = seat == 0 ? 1.0f : 0.42f;
                    totalDmg += Mathf.Max(1, Mathf.RoundToInt(AttackPower * seatScale * (focused ? 1.7f : 1.0f)));
                    SwordFired?.Invoke(seat, focused);
                }
                sfx?.PlaySword();
                EnemyHp = Mathf.Max(0, EnemyHp - totalDmg);
                if (EnemyHp <= 0) CompleteCurrentFloor();
            }
        }

        void CompleteCurrentFloor()
        {
            Save.completedFloors = Mathf.Max(Save.completedFloors, CurrentFloor);
            Save.xp += 18 + CurrentFloor * 2;
            Save.sand += IsBossFloor ? 5 : 2;
            while (Save.sand >= 4 && Save.forge < 5)
            {
                Save.sand -= 4;
                Save.forge++;
            }
            PersistSave();
            sfx?.PlayLoot();
            CalloutSpawned?.Invoke("灵宝入袋");
            StatusText = $"第 {CurrentFloor} 关告捷 · 祭炼 {Save.forge}/5 重";
            autoTimer = 1.5f;
            SetState(RunState.Won);
        }

        void SetState(RunState next)
        {
            State = next;
            StateChanged?.Invoke(next);
        }
    }
}
