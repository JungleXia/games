using System;
using UnityEngine;

[Serializable]
public class DomainConfig
{
    public string region, destination, bossId, boss, swordId, sword, reward;
    public int size, spawnZ, bossZ, bossHp, hit, range, trialStrikes;
    public float[] flight;
    public float rewardMultiplier;
    public float[] phases;
    public float windup, attackRate;
}

public interface IRepository
{
    bool IsCleared(string id);
    void Clear(string id);
}

public sealed class LocalProgress : IRepository
{
    public bool IsCleared(string id) => PlayerPrefs.GetInt("domain.clear." + id) == 1;
    public void Clear(string id)
    {
        PlayerPrefs.SetInt("domain.clear." + id, 1);
        PlayerPrefs.Save();
    }
}

public enum DomainCommand { Flight, Strike, Guard, Restart }

public sealed class FirstDomain : MonoBehaviour
{
    enum Phase { Explore, Duel, Trial, Fallen, Cleared }
    readonly IRepository repository = new LocalProgress();
    DomainConfig config;
    Transform hero, enemy, omen;
    Camera eye;
    Phase phase;
    int flight, health, enemyHealth, strikes;
    float cooldown, timer, shield;
    bool aiming;
    bool rewarded;
    Vector2 touchMove;
    public Material jade, ink, gold, cinnabar;

    void Start()
    {
        config = JsonUtility.FromJson<DomainConfig>(Resources.Load<TextAsset>("emei").text);
        Piece(PrimitiveType.Cube, new Vector3(0,-2,0), new Vector3(config.size,4,config.size), jade);
        Piece(PrimitiveType.Cube, new Vector3(0,.04f,16), new Vector3(14,.1f,158), gold);
        for (int i = 0; i < 48; i++)
        {
            float angle = i * 2.4f;
            float radius = 100 + (i * 17 % 140);
            float height = 25 + (i * 31 % 80);
            Piece(PrimitiveType.Sphere, new Vector3(Mathf.Sin(angle)*radius, 0, Mathf.Cos(angle)*radius),
                new Vector3(30+i%20,height,40), i%2==0 ? ink : jade);
        }
        foreach (int x in new[]{-8,8})
            Piece(PrimitiveType.Cube,new Vector3(x,5,config.bossZ-9),new Vector3(2,10,2),cinnabar);
        Piece(PrimitiveType.Cube,new Vector3(0,10,config.bossZ-9),new Vector3(22,2,4),ink);
        hero = Piece(PrimitiveType.Capsule,Vector3.zero,new Vector3(1.4f,1.5f,1.4f),jade);
        enemy = Piece(PrimitiveType.Capsule,new Vector3(0,3,config.bossZ),new Vector3(3,3,3),ink);
        Transform blade = Piece(PrimitiveType.Cube,Vector3.zero,new Vector3(.6f,.15f,4.5f),gold);
        blade.SetParent(hero,true);
        blade.localPosition = Vector3.down;
        omen = Piece(PrimitiveType.Cylinder,Vector3.zero,new Vector3(12,.08f,12),cinnabar);
        eye = Camera.main;
        rewarded = repository.IsCleared(config.bossId);
        ResetRun(rewarded);
    }

    Transform Piece(PrimitiveType type, Vector3 point, Vector3 scale, Material material)
    {
        var obj = GameObject.CreatePrimitive(type);
        obj.transform.SetParent(transform);
        obj.transform.position = point;
        obj.transform.localScale = scale;
        obj.GetComponent<Renderer>().sharedMaterial = material;
        return obj.transform;
    }

    void ResetRun(bool cleared)
    {
        phase = cleared ? Phase.Cleared : Phase.Explore;
        hero.position = new Vector3(0,3.5f,config.spawnZ);
        flight = 1;
        health = 100;
        enemyHealth = config.bossHp;
        strikes = 0;
        cooldown = shield = timer = 0;
        aiming = false;
        omen.gameObject.SetActive(false);
        enemy.gameObject.SetActive(!cleared);
        Follow();
    }

    void Follow()
    {
        eye.transform.position = hero.position + new Vector3(0,11,23);
        eye.transform.LookAt(hero.position + Vector3.back * 14);
        // Camera on +Z faces -Z. Keep screen-right aligned with movement.
    }

    public void Dispatch(DomainCommand command)
    {
        if (phase == Phase.Fallen || phase == Phase.Cleared)
        {
            if (command == DomainCommand.Restart) ResetRun(false);
            return;
        }
        if (command == DomainCommand.Flight) flight = (flight+1)%config.flight.Length;
        if (cooldown > 0) return;
        if (command == DomainCommand.Guard && phase == Phase.Trial) { shield = 1.2f; cooldown = 1.8f; }
        if (command != DomainCommand.Strike || phase != Phase.Duel || Vector3.Distance(hero.position,enemy.position)>config.range) return;
        cooldown = .48f;
        enemyHealth = Mathf.Max(0,enemyHealth-Mathf.RoundToInt(config.hit*(rewarded?config.rewardMultiplier:1)));
        if (enemyHealth > 0) return;
        phase = Phase.Trial;
        timer = 2.6f;
        enemy.gameObject.SetActive(false);
        omen.gameObject.SetActive(false);
    }

    void Update()
    {
        if (phase == Phase.Fallen || phase == Phase.Cleared) return;
        float dt = Time.deltaTime;
        cooldown -= dt;
        shield -= dt;
        if (Input.GetKeyDown(KeyCode.F)) Dispatch(DomainCommand.Flight);
        if (Input.GetKey(KeyCode.J)) Dispatch(DomainCommand.Strike);
        if (Input.GetKeyDown(KeyCode.K)) Dispatch(DomainCommand.Guard);
        float right = (Input.GetKey(KeyCode.D)?1:0)-(Input.GetKey(KeyCode.A)?1:0);
        float forward = (Input.GetKey(KeyCode.W)?1:0)-(Input.GetKey(KeyCode.S)?1:0);
        var input = Vector2.ClampMagnitude(new Vector2(right,forward)+touchMove,1);
        var p = hero.position - new Vector3(input.x,0,input.y)*(flight==0?12:flight==1?32:52)*dt;
        float edge = config.size * .5f;
        hero.position = new Vector3(Mathf.Clamp(p.x,-edge,edge),Mathf.Lerp(p.y,1.5f+config.flight[flight],dt*4),Mathf.Clamp(p.z,-edge,edge));
        Follow();
        float range = Vector3.Distance(hero.position, enemy.position);
        if (phase == Phase.Explore && range <= config.range) { phase=Phase.Duel; timer=1; }
        timer -= dt;
        if (timer > 0) return;
        if (phase == Phase.Trial)
        {
            health -= shield > 0 ? 3 : 37;
            strikes++;
            timer = 2.6f;
            if (health <= 0) phase = Phase.Fallen;
            else if (strikes >= config.trialStrikes) { repository.Clear(config.bossId); rewarded=true; phase=Phase.Cleared; }
        }
        else if (phase == Phase.Duel && (aiming || range <= config.range + 12))
        {
            int stage = Array.FindAll(config.phases, threshold => enemyHealth <= config.bossHp * threshold).Length;
            if (aiming)
            {
                if (Vector3.Distance(hero.position,omen.position + Vector3.up*1.4f) <= omen.localScale.x*.5f)
                    health -= 15+stage*4;
                if (health <= 0) phase=Phase.Fallen;
                timer=config.attackRate-stage*.55f;
            }
            else
            {
                omen.position=hero.position-Vector3.up*1.4f;
                omen.localScale=new Vector3(12+stage*4,.08f,12+stage*4);
                timer=config.windup;
            }
            aiming=!aiming;
            omen.gameObject.SetActive(aiming);
        }
    }

    void OnGUI()
    {
        if (config == null) return;
        float scale = Mathf.Clamp(Screen.width/960f,.75f,2);
        GUI.matrix=Matrix4x4.Scale(new Vector3(scale,scale,1));
        GUILayout.BeginArea(new Rect(18,16,430,120),GUI.skin.box);
        GUILayout.Label(config.region+" · "+config.destination+"    气血 "+Mathf.Max(0,health));
        string objective = phase switch {
            Phase.Explore => "沿山道前行，持"+(rewarded?config.reward:config.sword)+"探慈云地宫",
            Phase.Duel => config.boss+"  "+enemyHealth+" / "+config.bossHp+(aiming?" · 移步避杖":""),
            Phase.Trial => $"第 {strikes+1} 重青霄劫 · {Mathf.Max(0,timer):0.0} 秒后落雷",
            Phase.Fallen => "兵解归山", _ => "首通已录 · 获赐"+config.reward
        };
        GUILayout.Label(objective);
        if ((phase==Phase.Fallen || phase==Phase.Cleared) && GUILayout.Button("再入山门")) Dispatch(DomainCommand.Restart);
        GUILayout.EndArea();
        GUILayout.BeginArea(new Rect(16,Screen.height/scale-106,Screen.width/scale-32,100));
        GUILayout.BeginHorizontal();
        touchMove=Vector2.zero;
        if (GUILayout.RepeatButton("左",GUILayout.Height(52))) touchMove.x--;
        if (GUILayout.RepeatButton("前",GUILayout.Height(52))) touchMove.y++;
        if (GUILayout.RepeatButton("后",GUILayout.Height(52))) touchMove.y--;
        if (GUILayout.RepeatButton("右",GUILayout.Height(52))) touchMove.x++;
        if (GUILayout.Button("御剑",GUILayout.Height(52))) Dispatch(DomainCommand.Flight);
        if (GUILayout.RepeatButton("出剑",GUILayout.Height(52))) Dispatch(DomainCommand.Strike);
        if (GUILayout.Button("护法",GUILayout.Height(52))) Dispatch(DomainCommand.Guard);
        GUILayout.EndHorizontal();
        GUILayout.EndArea();
    }
}
