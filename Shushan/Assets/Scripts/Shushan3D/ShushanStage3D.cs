using System.Collections.Generic;
using UnityEngine;

namespace Shushan3D
{
    /// <summary>
    /// 真·水墨 HD-2D 立体舞台与真实 ParticleSystem / TrailRenderer / LineRenderer 战斗特效：
    /// 全部材质基于 Assets/Resources/ShushanMats 预烘焙模板实例化，Standalone 打包 100% 稳定显示。
    /// </summary>
    public sealed class ShushanStage3D : MonoBehaviour
    {
        ShushanCampaignLoop loop;
        ShushanArtBook artBook;
        Camera mainCam;
        Light sunLight;

        Renderer backdropRenderer;
        Transform mountainGroup;
        Transform baguaArray;
        Transform spellSigil;
        Transform domeShield;
        Transform goldenAura;
        Transform goldRingA;
        Transform goldRingB;
        Transform focusBeam;
        Transform warnPillar;
        Transform shockwaveRing;
        LineRenderer lightningBolt;

        ParticleSystem ambientMotes;
        ParticleSystem hitSparks;
        ParticleSystem goldAuraParticles;

        Transform yingqiongRoot;
        Transform enemyRoot;
        Material enemyMat;
        string currentEnemyAtlas = "";
        int currentRegion = -1;

        readonly List<CultivatorActor> allies = new List<CultivatorActor>();
        readonly List<FlyingSword> activeSwords = new List<FlyingSword>();
        readonly List<Transform> lanternCores = new List<Transform>();
        readonly List<Transform> billboards = new List<Transform>();

        Texture2D texGlow, texRuneRing, texHollowRing;
        Material matFloor, matStream, matBridge, matMountainNear, matMountainFar, matStone;
        Material matGold, matCyan, matWarn, matDome, matGoldAura, matBeam, matShadow;
        Material matTrailGold, matTrailCyan, matBagua, matSpellSigil, matShockwave, matLightning;

        float cameraShake;
        float enemyRecoil;
        float enemyFlash;
        float lastSwordTime;
        float shockwaveAge = 99f;
        float lightningAge = 99f;

        sealed class CultivatorActor
        {
            public Transform Root;
            public Transform CloudRing;
            public Material SpriteMat;
            public int Seat;
        }

        sealed class FlyingSword
        {
            public Transform Root;
            public Vector3 Start;
            public Vector3 Target;
            public float Progress;
            public float Side;
            public int Seat;
            public bool BurstFired;
        }

        void Start()
        {
            loop = GetComponent<ShushanCampaignLoop>() ?? FindObjectOfType<ShushanCampaignLoop>();
            artBook = new ShushanArtBook();
            mainCam = Camera.main;
            sunLight = FindObjectOfType<Light>();

            BuildMaterials();
            BuildDioramaEnvironment();
            BuildCultivatorSeats();
            BuildEnemyAndNpc();
            BuildCombatVfx();

            if (loop != null)
            {
                loop.SwordFired += OnSwordFired;
                loop.ImpactTriggered += OnImpact;
                loop.FloorChanged += OnFloorChanged;
                ApplyStageVisuals(loop.CurrentFloor);
            }
        }

        void OnDestroy()
        {
            if (loop != null)
            {
                loop.SwordFired -= OnSwordFired;
                loop.ImpactTriggered -= OnImpact;
                loop.FloorChanged -= OnFloorChanged;
            }
        }

        void BuildMaterials()
        {
            texGlow       = ShushanPalette.MakeSoftGlowTex();
            texRuneRing   = ShushanPalette.MakeRuneRingTex(true);
            texHollowRing = ShushanPalette.MakeRuneRingTex(false);

            matFloor = ShushanPalette.CreateUrpLit(ShushanPalette.MossFloor, 0.06f);
            var floorTex = artBook.GetTexture("mangcang-floor-material");
            if (floorTex != null)
            {
                matFloor.SetTexture("_BaseMap", floorTex);
                matFloor.SetTextureScale("_BaseMap", new Vector2(18f, 18f));
                matFloor.SetColor("_BaseColor", ShushanPalette.Hex("#A5B2A8"));
            }

            matStream = ShushanPalette.CreateUrpLit(ShushanPalette.StreamJade, 0.35f);
            var streamTex = artBook.GetTexture("stream-material");
            if (streamTex != null)
            {
                matStream.SetTexture("_BaseMap", streamTex);
                matStream.SetTextureScale("_BaseMap", new Vector2(1f, 16f));
                matStream.SetColor("_BaseColor", ShushanPalette.Hex("#A4B8B0"));
            }

            matBridge = ShushanPalette.CreateUrpLit(ShushanPalette.Hex("#8E7758"), 0.08f);
            var bridgeTex = artBook.GetTexture("bridge-material");
            if (bridgeTex != null) matBridge.SetTexture("_BaseMap", bridgeTex);

            matMountainNear = ShushanPalette.CreateUrpLit(ShushanPalette.MountainNear, 0.04f);
            matMountainFar  = ShushanPalette.CreateUrpLit(ShushanPalette.MountainFar, 0.04f);
            matStone        = ShushanPalette.CreateUrpLit(ShushanPalette.StoneDark, 0.06f);
            matGold         = ShushanPalette.CreateUrpLit(ShushanPalette.SwordGold, 0.45f, ShushanPalette.SwordGold * 1.8f);
            matCyan         = ShushanPalette.CreateUrpLit(ShushanPalette.SpiritCyan, 0.4f, ShushanPalette.SpiritCyan * 1.8f);

            matTrailGold  = ShushanPalette.CreateAdditive(ShushanPalette.SwordGold, 0.92f, texGlow);
            matTrailCyan  = ShushanPalette.CreateAdditive(ShushanPalette.SpiritCyan, 0.92f, texGlow);
            matBagua      = ShushanPalette.CreateAdditive(ShushanPalette.SpiritCyan, 0.72f, texRuneRing);
            matSpellSigil = ShushanPalette.CreateAdditive(ShushanPalette.SwordGold, 0.88f, texRuneRing);
            matDome       = ShushanPalette.CreateAdditive(ShushanPalette.SpiritCyan, 0.22f);
            matGoldAura   = ShushanPalette.CreateAdditive(ShushanPalette.SwordGold, 0.78f, texHollowRing);
            matBeam       = ShushanPalette.CreateAdditive(ShushanPalette.SwordGold, 0.42f);
            matWarn       = ShushanPalette.CreateAdditive(ShushanPalette.CinnabarWarn, 0.34f);
            matShockwave  = ShushanPalette.CreateAdditive(ShushanPalette.SwordGold, 0.92f, texHollowRing);
            matLightning  = ShushanPalette.CreateAdditive(ShushanPalette.LightningHue, 0.95f, texGlow);
            matShadow     = ShushanPalette.CreateAlpha(ShushanPalette.InkAbyss, 0.48f, texGlow);
        }

        void BuildDioramaEnvironment()
        {
            CreatePart(PrimitiveType.Cube, "ValleyFloor", transform, new Vector3(0, -1f, 0), new Vector3(130, 2, 150), matFloor);
            CreatePart(PrimitiveType.Cube, "JadeStream", transform, new Vector3(0, 0.03f, 2), new Vector3(6.0f, 0.08f, 120), matStream);
            CreatePart(PrimitiveType.Cube, "WoodenBridge", transform, new Vector3(0, 0.36f, 1.4f), new Vector3(9.4f, 0.45f, 1.4f), matBridge);

            // 地域远景手绘幕布
            var bgQuad = GameObject.CreatePrimitive(PrimitiveType.Quad);
            bgQuad.name = "RegionalBackdrop";
            Destroy(bgQuad.GetComponent<Collider>());
            bgQuad.transform.SetParent(transform, false);
            bgQuad.transform.localPosition = new Vector3(0, 14f, -38f);
            bgQuad.transform.localScale = new Vector3(66f, 44f, 1f);
            backdropRenderer = bgQuad.GetComponent<Renderer>();
            backdropRenderer.sharedMaterial = ShushanPalette.CreateUrpLit(Color.white, 0f);
            bgQuad.SetActive(false);

            // 莽苍山多层水墨远山
            mountainGroup = new GameObject("InkMountains").transform;
            mountainGroup.SetParent(transform);
            for (int i = 0; i < 14; i++)
            {
                bool far = i >= 7;
                float x = ((i % 7) - 3) * 14f + (far ? 4f : 0f);
                float z = far ? -56f : -38f;
                float h = (far ? 28f : 19f) + (i * 7 % 10);
                var peak = CreatePart(PrimitiveType.Sphere, "InkMountain_" + i, mountainGroup,
                    new Vector3(x, h * 0.35f - 4f, z), new Vector3(19 + (i % 5) * 3, h, 14),
                    far ? matMountainFar : matMountainNear);
                peak.rotation = Quaternion.Euler(0, i * 21f, 0);
            }

            CreatePaintedProp("LeftPine",  new Vector3(-8.2f, 0, -6.5f), 8.2f, "mangcang-props", 0);
            CreatePaintedProp("RightPine", new Vector3(8.6f,  0, -8.2f), 8.8f, "mangcang-props", 0);
            CreatePaintedProp("LeftRock",  new Vector3(-6.4f, 0, -2.5f), 3.4f, "mangcang-props", 2);
            CreatePaintedProp("RightRock", new Vector3(6.8f,  0, -3.2f), 3.0f, "mangcang-props", 3);

            // 四座青石暖光灯柱
            Vector3[] lanternSpots =
            {
                new Vector3(-6.2f, 0, -1.8f), new Vector3(6.2f, 0, -1.8f),
                new Vector3(-6.8f, 0,  5.4f), new Vector3(6.8f, 0,  5.4f)
            };
            foreach (var spot in lanternSpots)
            {
                var lantern = new GameObject("StoneLantern").transform;
                lantern.SetParent(transform);
                lantern.position = spot;
                CreatePart(PrimitiveType.Cylinder, "Base", lantern, new Vector3(0, 0.25f, 0), new Vector3(0.95f, 0.25f, 0.95f), matStone);
                CreatePart(PrimitiveType.Cylinder, "Post", lantern, new Vector3(0, 1.15f, 0), new Vector3(0.32f, 0.85f, 0.32f), matStone);
                var core = CreatePart(PrimitiveType.Cube, "FlameCore", lantern, new Vector3(0, 2.15f, 0), new Vector3(0.38f, 0.38f, 0.38f), matGold);
                core.rotation = Quaternion.Euler(45, 45, 0);
                lanternCores.Add(core);
                CreatePart(PrimitiveType.Cube, "Cap", lantern, new Vector3(0, 2.55f, 0), new Vector3(0.9f, 0.22f, 0.9f), matStone);
            }

            // 地面发光八卦剑阵法盘（空心旋转符纹 Quad，而非实心圆柱）
            baguaArray = CreateFlatQuad("BaguaArray", transform, new Vector3(0, 0.10f, 5.2f), 11.5f, matBagua);
        }

        void BuildCultivatorSeats()
        {
            for (int seat = 0; seat < 9; seat++)
            {
                var root = new GameObject("Cultivator_" + seat).transform;
                root.SetParent(transform);

                var mat = artBook.CreateBillboardMaterial("sword-cultivator-alpha", 0, true);
                var quad = CreateBillboardQuad("Sprite", root, new Vector3(0, 1.85f, 0), new Vector3(2.85f, 3.4f, 1f), mat);
                billboards.Add(quad);

                CreateFlatQuad("Shadow", root, new Vector3(0, -0.66f, 0), 2.1f, matShadow);

                // 脚踏 3D 悬浮本命灵剑 + 发光空心云气剑环
                var mount = new GameObject("SwordMount").transform;
                mount.SetParent(root, false);
                mount.localPosition = new Vector3(0, 0.05f, 0);
                CreatePart(PrimitiveType.Cube, "Blade", mount, new Vector3(0, 0, -0.25f), new Vector3(0.24f, 0.07f, 3.1f), seat == 0 ? matGold : matCyan);
                CreatePart(PrimitiveType.Cube, "Guard", mount, new Vector3(0, 0, 0.95f), new Vector3(0.82f, 0.11f, 0.16f), matGold);
                var cloudRing = CreateFlatQuad("CloudRing", mount, new Vector3(0, -0.08f, 0), 2.6f, seat == 0 ? matGoldAura : matBagua);

                allies.Add(new CultivatorActor { Root = root, CloudRing = cloudRing, SpriteMat = mat, Seat = seat });
            }
        }

        void BuildEnemyAndNpc()
        {
            yingqiongRoot = new GameObject("LiYingqiong").transform;
            yingqiongRoot.SetParent(transform);
            yingqiongRoot.position = new Vector3(5.6f, 0.15f, -1.6f);
            var yqMat = artBook.CreateBillboardMaterial("li-yingqiong", 0, true);
            billboards.Add(CreateBillboardQuad("Sprite", yingqiongRoot, new Vector3(0, 1.95f, 0), new Vector3(2.6f, 3.6f, 1f), yqMat));
            CreateFlatQuad("Shadow", yingqiongRoot, new Vector3(0, 0.06f, 0), 2.2f, matShadow);

            enemyRoot = new GameObject("EnemyBoss").transform;
            enemyRoot.SetParent(transform);
            enemyRoot.position = new Vector3(0, 0, -5.2f);
            enemyMat = artBook.CreateBillboardMaterial("chaser", 0, true);
            billboards.Add(CreateBillboardQuad("EnemySprite", enemyRoot, new Vector3(0, 2.35f, 0), new Vector3(4.6f, 4.6f, 1f), enemyMat));
            CreateFlatQuad("Shadow", enemyRoot, new Vector3(0, 0.08f, 0), 4.0f, matShadow);
        }

        void BuildCombatVfx()
        {
            // 1. 悬浮灵气微粒（真实 ParticleSystem 60 颗上升青金光点）
            var moteObj = new GameObject("AmbientQiMotes");
            moteObj.transform.SetParent(transform);
            moteObj.transform.position = new Vector3(0, 1.2f, 0);
            ambientMotes = moteObj.AddComponent<ParticleSystem>();
            var amMain = ambientMotes.main;
            amMain.startLifetime = 4.2f;
            amMain.startSpeed = 0.8f;
            amMain.startSize = 0.28f;
            amMain.maxParticles = 70;
            amMain.startColor = new ParticleSystem.MinMaxGradient(ShushanPalette.SpiritCyan, ShushanPalette.SwordGold);
            var amEmit = ambientMotes.emission;
            amEmit.rateOverTime = 16f;
            var amShape = ambientMotes.shape;
            amShape.shapeType = ParticleSystemShapeType.Box;
            amShape.scale = new Vector3(18f, 1f, 22f);
            var amVel = ambientMotes.velocityOverLifetime;
            amVel.enabled = true;
            amVel.y = 0.9f;
            var amRen = moteObj.GetComponent<ParticleSystemRenderer>();
            amRen.sharedMaterial = matTrailCyan;

            // 2. 命中剑花爆发粒子系统（真实 ParticleSystem，每次飞剑命中喷发 24 颗金青火星）
            var sparkObj = new GameObject("SwordHitSparks");
            sparkObj.transform.SetParent(transform);
            hitSparks = sparkObj.AddComponent<ParticleSystem>();
            var hsMain = hitSparks.main;
            hsMain.playOnAwake = false;
            hsMain.loop = false;
            hsMain.startLifetime = 0.42f;
            hsMain.startSpeed = new ParticleSystem.MinMaxCurve(4.5f, 9.5f);
            hsMain.startSize = new ParticleSystem.MinMaxCurve(0.22f, 0.48f);
            hsMain.gravityModifier = 0.8f;
            hsMain.startColor = new ParticleSystem.MinMaxGradient(ShushanPalette.SwordGold, ShushanPalette.SpiritCyan);
            var hsEmit = hitSparks.emission;
            hsEmit.rateOverTime = 0f;
            var hsShape = hitSparks.shape;
            hsShape.shapeType = ParticleSystemShapeType.Sphere;
            hsShape.radius = 0.4f;
            var hsRen = sparkObj.GetComponent<ParticleSystemRenderer>();
            hsRen.sharedMaterial = matTrailGold;

            // 3. 命中扩散冲击波空心光环
            shockwaveRing = CreateFlatQuad("HitShockwave", transform, new Vector3(0, 0.35f, -5.2f), 1.5f, matShockwave);
            shockwaveRing.gameObject.SetActive(false);

            // 4. 青金护法穹顶罩 + 角色周身空心双环金光护体 + 上升金光粒子
            domeShield = CreatePart(PrimitiveType.Sphere, "DomeShield", transform, new Vector3(0, 0.4f, 5.2f), new Vector3(8.4f, 6.2f, 8.4f), matDome);
            domeShield.gameObject.SetActive(false);

            goldenAura = new GameObject("GoldenBodyAura").transform;
            goldenAura.SetParent(allies[0].Root, false);
            goldRingA = CreateFlatQuad("GoldRingA", goldenAura, new Vector3(0, 1.55f, 0), 3.4f, matGoldAura);
            goldRingA.localRotation = Quaternion.Euler(65f, 0f, 0f);
            goldRingB = CreateFlatQuad("GoldRingB", goldenAura, new Vector3(0, 2.05f, 0), 3.1f, matGoldAura);
            goldRingB.localRotation = Quaternion.Euler(115f, 0f, 0f);

            var goldPsObj = new GameObject("GoldAuraSparks");
            goldPsObj.transform.SetParent(goldenAura, false);
            goldAuraParticles = goldPsObj.AddComponent<ParticleSystem>();
            var gpMain = goldAuraParticles.main;
            gpMain.startLifetime = 0.9f;
            gpMain.startSpeed = 2.6f;
            gpMain.startSize = 0.32f;
            gpMain.startColor = ShushanPalette.SwordGold;
            var gpEmit = goldAuraParticles.emission;
            gpEmit.rateOverTime = 24f;
            var gpShape = goldAuraParticles.shape;
            gpShape.shapeType = ParticleSystemShapeType.Circle;
            gpShape.radius = 1.3f;
            gpShape.rotation = new Vector3(-90f, 0f, 0f);
            goldPsObj.GetComponent<ParticleSystemRenderer>().sharedMaterial = matTrailGold;
            goldenAura.gameObject.SetActive(false);

            // 5. 施法特效：脚下旋转六芒施法法印 + 目标冲天金青剑气光柱
            spellSigil = CreateFlatQuad("SpellSigil", transform, new Vector3(0, 0.16f, 5.2f), 6.2f, matSpellSigil);
            spellSigil.gameObject.SetActive(false);

            focusBeam = CreatePart(PrimitiveType.Cylinder, "FocusSpellBeam", transform, new Vector3(0, 4.8f, -5.2f), new Vector3(2.8f, 4.8f, 2.8f), matBeam);
            focusBeam.gameObject.SetActive(false);

            // 6. 敌招朱砂预警光柱
            warnPillar = CreatePart(PrimitiveType.Cylinder, "WarningPillar", transform, new Vector3(0, 3.2f, 5.2f), new Vector3(5.0f, 3.2f, 5.0f), matWarn);
            warnPillar.gameObject.SetActive(false);

            // 7. 渡劫天雷 3D 锯齿紫金雷电光柱（LineRenderer）
            var boltObj = new GameObject("TribulationLightning");
            boltObj.transform.SetParent(transform);
            lightningBolt = boltObj.AddComponent<LineRenderer>();
            lightningBolt.positionCount = 10;
            lightningBolt.startWidth = 0.65f;
            lightningBolt.endWidth = 0.22f;
            lightningBolt.sharedMaterial = matLightning;
            lightningBolt.startColor = ShushanPalette.LightningHue;
            lightningBolt.endColor = ShushanPalette.SwordGold;
            lightningBolt.enabled = false;
        }

        void TriggerHitBurst(Vector3 pos)
        {
            if (hitSparks != null)
            {
                hitSparks.transform.position = pos;
                hitSparks.Emit(22);
            }
            shockwaveAge = 0f;
            shockwaveRing.position = new Vector3(pos.x, 0.35f, pos.z);
            shockwaveRing.gameObject.SetActive(true);
        }

        void TriggerLightningBolt(Vector3 targetPos)
        {
            lightningAge = 0f;
            lightningBolt.enabled = true;
            for (int i = 0; i < 10; i++)
            {
                float u = i / 9f;
                Vector3 p = Vector3.Lerp(targetPos + Vector3.up * 18f, targetPos, u);
                if (i > 0 && i < 9)
                {
                    p.x += Random.Range(-1.1f, 1.1f);
                    p.z += Random.Range(-0.8f, 0.8f);
                }
                lightningBolt.SetPosition(i, p);
            }
        }

        void OnFloorChanged(int floor) => ApplyStageVisuals(floor);

        void ApplyStageVisuals(int floor)
        {
            if (loop == null) return;
            int region = loop.CurrentRegionIndex;
            if (region != currentRegion)
            {
                currentRegion = region;
                var theme = ShushanArtBook.RealmThemes[Mathf.Clamp(region, 0, ShushanArtBook.RealmThemes.Length - 1)];
                RenderSettings.fogColor = theme.FogColor;
                if (mainCam != null) mainCam.backgroundColor = theme.FogColor;
                if (sunLight != null) sunLight.color = theme.SunColor;
                matFloor.SetColor("_BaseColor", theme.GroundTint);

                var bgTex = artBook.GetTexture(theme.BackdropKey);
                bool hasBackdrop = bgTex != null;
                backdropRenderer.gameObject.SetActive(hasBackdrop);
                mountainGroup.gameObject.SetActive(!hasBackdrop);
                if (hasBackdrop)
                {
                    backdropRenderer.sharedMaterial.SetTexture("_BaseMap", bgTex);
                    backdropRenderer.sharedMaterial.SetColor("_BaseColor", Color.white);
                }
            }

            yingqiongRoot.gameObject.SetActive(floor <= 3);

            string atlas = ShushanArtBook.EnemyAtlasFor(floor, region);
            if (atlas != currentEnemyAtlas)
            {
                currentEnemyAtlas = atlas;
                var tex = artBook.GetTexture(atlas);
                if (tex != null) enemyMat.SetTexture("_BaseMap", tex);
            }
            enemyRoot.localScale = Vector3.one * (loop.IsBossFloor ? 1.28f : 0.94f);
        }

        void OnSwordFired(int seat, bool focused)
        {
            if (seat < 0 || seat >= allies.Count) return;
            lastSwordTime = Time.time;

            var obj = new GameObject("FlyingSword_" + seat);
            obj.transform.SetParent(transform);
            bool gold = focused || seat == 0;
            CreatePart(PrimitiveType.Cube, "Blade", obj.transform, Vector3.zero, new Vector3(0.22f, 0.09f, 2.5f), gold ? matGold : matCyan);

            // 宽幅渐变 3D 剑光拖尾丝带（使用预烘焙 Additive 材质 + 鲜艳渐变）
            var trail = obj.AddComponent<TrailRenderer>();
            trail.time = 0.34f;
            trail.startWidth = focused ? 0.78f : 0.52f;
            trail.endWidth = 0.03f;
            trail.sharedMaterial = gold ? matTrailGold : matTrailCyan;
            var grad = new Gradient();
            Color headCol = gold ? ShushanPalette.SwordGold : ShushanPalette.SpiritCyan;
            grad.SetKeys(
                new[] { new GradientColorKey(Color.white, 0f), new GradientColorKey(headCol, 0.3f), new GradientColorKey(headCol, 1f) },
                new[] { new GradientAlphaKey(1f, 0f), new GradientAlphaKey(0.85f, 0.5f), new GradientAlphaKey(0f, 1f) }
            );
            trail.colorGradient = grad;

            activeSwords.Add(new FlyingSword
            {
                Root = obj.transform,
                Start = allies[seat].Root.position + Vector3.up * 1.45f,
                Target = enemyRoot.position + Vector3.up * 2.1f,
                Progress = 0f,
                Side = (seat % 2 == 0) ? 1f : -1f,
                Seat = seat
            });
        }

        void OnImpact(bool countered, int damage)
        {
            cameraShake = Mathf.Max(cameraShake, countered ? 0.55f : 0.95f);
            if (loop != null && loop.State == RunState.Trial)
            {
                TriggerLightningBolt(allies[0].Root.position);
                TriggerHitBurst(allies[0].Root.position + Vector3.up * 1.4f);
            }
            else if (countered)
            {
                enemyRecoil = 1f;
                enemyFlash = 1f;
                TriggerHitBurst(enemyRoot.position + Vector3.up * 2.0f);
            }
        }

        void Update()
        {
            float t = Time.time;
            float dt = Time.deltaTime;

            if (matStream != null) matStream.SetTextureOffset("_BaseMap", new Vector2(0, (t * 0.28f) % 1f));

            // 9 剑位御剑飞行
            int activeCount = loop != null ? (1 + loop.ActiveAllies) : 1;
            bool attacking = (t - lastSwordTime) < 0.32f;
            for (int i = 0; i < allies.Count; i++)
            {
                var actor = allies[i];
                bool visible = i < activeCount;
                actor.Root.gameObject.SetActive(visible);
                if (!visible) continue;

                int row = i / 5;
                int col = i % 5;
                float baseX = (col - 2) * 2.55f + (row == 1 ? 1.15f : 0f);
                float baseZ = 4.8f + row * 2.4f;
                float patrolX = Mathf.Sin(t * 1.15f + i * 1.25f) * 0.42f;
                float hoverY = 0.78f + Mathf.Sin(t * 2.7f + i * 0.9f) * 0.16f;
                actor.Root.position = new Vector3(baseX + patrolX, hoverY, baseZ);
                actor.Root.rotation = Quaternion.Euler(0, 0, -Mathf.Cos(t * 1.15f + i * 1.25f) * 4f);
                actor.CloudRing.Rotate(Vector3.forward, (115f + i * 12f) * dt, Space.Self);
                ShushanArtBook.SetAtlasPose(actor.SpriteMat, attacking ? 3 : 0, true);
            }

            // 敌方呼吸与受击闪白击退
            enemyRecoil = Mathf.Max(0f, enemyRecoil - dt * 5.2f);
            enemyFlash = Mathf.Max(0f, enemyFlash - dt * 6f);
            bool enemyAlive = loop == null || (loop.State != RunState.Won && loop.State != RunState.Trial);
            enemyRoot.gameObject.SetActive(enemyAlive);
            if (enemyAlive)
            {
                int pose = enemyFlash > 0.15f ? 3
                    : (loop != null && loop.WarningRemaining > 0f) ? (loop.WarningRemaining < 0.45f ? 2 : 1)
                    : 0;
                ShushanArtBook.SetAtlasPose(enemyMat, pose, true);
                enemyMat.SetColor("_BaseColor", Color.Lerp(Color.white, ShushanPalette.SwordGold * 1.4f, enemyFlash));
                enemyRoot.position = new Vector3(0, Mathf.Abs(Mathf.Sin(t * 2.6f)) * 0.14f, -5.2f - enemyRecoil * 0.75f);
            }

            foreach (var core in lanternCores) core.Rotate(Vector3.up, 70f * dt, Space.World);
            baguaArray.Rotate(Vector3.forward, 26f * dt, Space.Self);

            // 3D 贝塞尔弧线飞剑更新 + 命中爆发粒子与冲击波
            for (int i = activeSwords.Count - 1; i >= 0; i--)
            {
                var sw = activeSwords[i];
                sw.Progress += dt * 2.4f;
                if (sw.Progress >= 1f)
                {
                    Destroy(sw.Root.gameObject);
                    activeSwords.RemoveAt(i);
                    continue;
                }
                bool outb = sw.Progress <= 0.55f;
                float u = outb ? sw.Progress / 0.55f : (sw.Progress - 0.55f) / 0.45f;
                Vector3 from = outb ? sw.Start : sw.Target;
                Vector3 to = outb ? sw.Target : sw.Start;
                float spread = 2.0f + (sw.Seat % 4) * 0.65f;
                Vector3 ctrl = (from + to) * 0.5f + new Vector3(sw.Side * (outb ? spread : -spread * 0.7f), 3.0f + (sw.Seat % 3) * 0.4f, 0);
                Vector3 pos = (1 - u) * (1 - u) * from + 2 * (1 - u) * u * ctrl + u * u * to;
                Vector3 dir = 2 * (1 - u) * (ctrl - from) + 2 * u * (to - ctrl);
                sw.Root.position = pos;
                if (dir.sqrMagnitude > 0.001f) sw.Root.rotation = Quaternion.LookRotation(dir);
                if (outb && u > 0.88f && !sw.BurstFired)
                {
                    sw.BurstFired = true;
                    enemyRecoil = Mathf.Max(enemyRecoil, 0.45f);
                    enemyFlash = Mathf.Max(enemyFlash, 0.72f);
                    if (sw.Seat == 0) TriggerHitBurst(sw.Target);
                }
            }

            // 命中冲击波扩散
            if (shockwaveAge < 0.36f)
            {
                shockwaveAge += dt;
                float k = shockwaveAge / 0.36f;
                shockwaveRing.localScale = Vector3.one * (1.8f + k * 5.2f);
                if (shockwaveAge >= 0.36f) shockwaveRing.gameObject.SetActive(false);
            }

            // 天雷雷电闪现衰减
            if (lightningAge < 0.28f)
            {
                lightningAge += dt;
                if (lightningAge >= 0.28f) lightningBolt.enabled = false;
            }

            if (loop != null)
            {
                bool guarded = (loop.Shield > 0 || loop.TrialGuarded) && (loop.State == RunState.Fight || loop.State == RunState.Trial);
                domeShield.gameObject.SetActive(guarded);
                goldenAura.gameObject.SetActive(guarded);
                if (guarded)
                {
                    goldRingA.Rotate(Vector3.forward, 145f * dt, Space.Self);
                    goldRingB.Rotate(Vector3.forward, -125f * dt, Space.Self);
                }

                bool focused = loop.State == RunState.Fight && loop.BattleTime < loop.FocusUntil;
                spellSigil.gameObject.SetActive(focused || loop.State == RunState.Trial);
                if (spellSigil.gameObject.activeSelf)
                {
                    spellSigil.position = new Vector3(allies[0].Root.position.x, 0.16f, allies[0].Root.position.z);
                    spellSigil.Rotate(Vector3.forward, 110f * dt, Space.Self);
                }
                focusBeam.gameObject.SetActive(focused);
                if (focused) focusBeam.Rotate(Vector3.up, 160f * dt);

                bool warn = loop.State == RunState.Fight && loop.WarningRemaining > 0f;
                warnPillar.gameObject.SetActive(warn);
                if (warn) warnPillar.Rotate(Vector3.up, -95f * dt);
            }

            if (mainCam != null)
            {
                cameraShake = Mathf.Max(0f, cameraShake - dt * 2.6f);
                float sp = cameraShake * cameraShake;
                Vector3 shake = new Vector3(Mathf.Sin(t * 48f) * 0.45f * sp, Mathf.Cos(t * 62f) * 0.35f * sp, 0);
                float warnPull = (loop != null && loop.WarningRemaining > 0f) ? 1.8f : 0f;
                Vector3 targetPos = new Vector3(1.2f + Mathf.Sin(t * 0.42f) * 1.15f, 13.6f - warnPull * 0.5f, 24.8f - warnPull) + shake;
                mainCam.transform.position = Vector3.Lerp(mainCam.transform.position, targetPos, 1f - Mathf.Exp(-dt * 5f));
                mainCam.transform.LookAt(new Vector3(0, 1.5f, -1.6f) + shake * 0.35f);

                Quaternion faceCam = Quaternion.LookRotation(mainCam.transform.forward, Vector3.up);
                foreach (var b in billboards)
                {
                    if (b != null) b.rotation = faceCam;
                }
            }
        }

        void CreatePaintedProp(string name, Vector3 pos, float size, string atlasKey, int pose)
        {
            var holder = new GameObject(name).transform;
            holder.SetParent(transform);
            holder.position = pos;
            var mat = artBook.CreateBillboardMaterial(atlasKey, pose, true);
            billboards.Add(CreateBillboardQuad("PropQuad", holder, new Vector3(0, size * 0.46f, 0), new Vector3(size, size * 0.92f, 1f), mat));
        }

        static Transform CreateFlatQuad(string name, Transform parent, Vector3 localPos, float size, Material mat)
        {
            var q = GameObject.CreatePrimitive(PrimitiveType.Quad);
            q.name = name;
            Destroy(q.GetComponent<Collider>());
            q.transform.SetParent(parent, false);
            q.transform.localPosition = localPos;
            q.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            q.transform.localScale = new Vector3(size, size, 1f);
            q.GetComponent<Renderer>().sharedMaterial = mat;
            return q.transform;
        }

        static Transform CreateBillboardQuad(string name, Transform parent, Vector3 localPos, Vector3 scale, Material mat)
        {
            var q = GameObject.CreatePrimitive(PrimitiveType.Quad);
            q.name = name;
            Destroy(q.GetComponent<Collider>());
            q.transform.SetParent(parent, false);
            q.transform.localPosition = localPos;
            q.transform.localScale = scale;
            q.GetComponent<Renderer>().sharedMaterial = mat;
            return q.transform;
        }

        static Transform CreatePart(PrimitiveType type, string name, Transform parent, Vector3 localPos, Vector3 scale, Material mat)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = name;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            go.transform.localScale = scale;
            var col = go.GetComponent<Collider>();
            if (col != null) Destroy(col);
            go.GetComponent<Renderer>().sharedMaterial = mat;
            return go.transform;
        }
    }
}
