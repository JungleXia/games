using System.Collections.Generic;
using UnityEngine;

namespace Shushan3D
{
    public struct RealmVisualTheme
    {
        public string Name;
        public string BackdropKey;
        public Color FogColor;
        public Color SunColor;
        public Color GroundTint;
        public Color ArrayColor;
    }

    /// <summary>
    /// HD-2D 水墨纸片立绘资源表与 2x2 四姿势图集 UV 裁剪器。
    /// 直接加载 Assets/Resources/Art/ 下的手绘 PNG 资产。
    /// </summary>
    public sealed class ShushanArtBook
    {
        readonly Dictionary<string, Texture2D> textures = new Dictionary<string, Texture2D>();

        public static readonly RealmVisualTheme[] RealmThemes =
        {
            new RealmVisualTheme { Name = "莽苍山",   BackdropKey = "",                    FogColor = ShushanPalette.Hex("#B7CFC2"), SunColor = ShushanPalette.Hex("#FFE4B2"), GroundTint = ShushanPalette.Hex("#9EAFA2"), ArrayColor = ShushanPalette.Hex("#8BE2C7") },
            new RealmVisualTheme { Name = "慈云寺",   BackdropKey = "ciyun-court",         FogColor = ShushanPalette.Hex("#B2BDB3"), SunColor = ShushanPalette.Hex("#FFD59C"), GroundTint = ShushanPalette.Hex("#9B988D"), ArrayColor = ShushanPalette.Hex("#E8C47A") },
            new RealmVisualTheme { Name = "岷江水眼", BackdropKey = "river-eye",           FogColor = ShushanPalette.Hex("#8FAEB8"), SunColor = ShushanPalette.Hex("#DFF5FF"), GroundTint = ShushanPalette.Hex("#6B949E"), ArrayColor = ShushanPalette.Hex("#7EE7F2") },
            new RealmVisualTheme { Name = "百蛮山",   BackdropKey = "poison-den",          FogColor = ShushanPalette.Hex("#708474"), SunColor = ShushanPalette.Hex("#D9E8A8"), GroundTint = ShushanPalette.Hex("#617865"), ArrayColor = ShushanPalette.Hex("#A2E37D") },
            new RealmVisualTheme { Name = "东海",     BackdropKey = "east-sea",            FogColor = ShushanPalette.Hex("#90B8CC"), SunColor = ShushanPalette.Hex("#FFF0CF"), GroundTint = ShushanPalette.Hex("#5E8FA6"), ArrayColor = ShushanPalette.Hex("#76E0FF") },
            new RealmVisualTheme { Name = "幻波池",   BackdropKey = "illusion-pool",       FogColor = ShushanPalette.Hex("#8F9BBD"), SunColor = ShushanPalette.Hex("#EED9FF"), GroundTint = ShushanPalette.Hex("#6E779C"), ArrayColor = ShushanPalette.Hex("#C29EFF") },
            new RealmVisualTheme { Name = "紫云宫",   BackdropKey = "purple-cloud-palace", FogColor = ShushanPalette.Hex("#9E91BA"), SunColor = ShushanPalette.Hex("#FFDFCA"), GroundTint = ShushanPalette.Hex("#7C6F99"), ArrayColor = ShushanPalette.Hex("#E3A8FF") },
            new RealmVisualTheme { Name = "北海龙渊", BackdropKey = "north-sea",           FogColor = ShushanPalette.Hex("#859FB2"), SunColor = ShushanPalette.Hex("#D9EEFF"), GroundTint = ShushanPalette.Hex("#5B788E"), ArrayColor = ShushanPalette.Hex("#8CD9FF") }
        };

        public Texture2D GetTexture(string key)
        {
            if (string.IsNullOrEmpty(key)) return null;
            if (textures.TryGetValue(key, out var cached)) return cached;
            var loaded = Resources.Load<Texture2D>("Art/" + key);
            textures[key] = loaded;
            return loaded;
        }

        public static string EnemyAtlasFor(int floor, int realm)
        {
            if (floor <= 2) return "chaser";
            if (floor == 3) return "shankui";
            if (floor < 26) return "wood-wraith";
            if (floor == 50) return "fayuan";
            if (floor == 75) return "zhitong";
            if (floor < 76) return "ciyun-guard";
            if (floor == 100) return "cold-drake-clean";
            if (floor < 100) return "water-scale";
            if (floor == 225) return "silkworm-swarm";
            if (floor == 250) return "green-patriarch";
            if (floor == 400) return "sea-snake-king";
            if (floor == 425 || floor == 475) return "red-tide-commander";
            if (floor == 525) return "fire-gate-general";
            if (floor == 600) return "taiyin-spirit";
            if (floor == 825) return "twin-sword-trial";
            if (floor == 1000) return "northern-dragon";
            return realm switch
            {
                0 => "wood-wraith",
                1 => "ciyun-guard",
                2 => "water-scale",
                3 => "silkworm-swarm",
                4 => "sea-snake-king",
                5 => "taiyin-spirit",
                6 => "fire-gate-general",
                _ => "northern-dragon"
            };
        }

        public static string BossTitleFor(int floor, int realm)
        {
            return floor switch
            {
                1 => "林口截敌 · 追兽",
                2 => "独木护猿 · 追兽",
                3 => "莽苍山 · 紫郢斩魈",
                26 => "慈云外围 · 筑基劫",
                50 => "慈云寺 · 法元",
                75 => "慈云寺 · 智通",
                88 => "岷江水眼 · 炉外截炼",
                92 => "岷江水眼 · 左炉试火",
                94 => "岷江水眼 · 三炉接力",
                100 => "岷江水眼 · 寒螭",
                225 => "百蛮山 · 金蚕蛊群",
                250 => "百蛮山 · 绿袍老祖",
                400 => "东海 · 海蛇王",
                425 => "东海 · 赤潮水将（大风橹）",
                450 => "东海 · 玄甲水妖（巽风帆）",
                475 => "东海 · 赤潮龙君（灵遁舵）",
                525 => "幻波池 · 火门镇将",
                600 => "幻波池 · 太阴阵灵",
                700 => "幻波池 · 灯前魔影",
                800 => "紫云宫 · 太乙雷灵",
                825 => "北海 · 紫青试剑",
                900 => "北海 · 镇鼎冰龙",
                950 => "北海 · 金身魔影",
                1000 => "北海 · 终劫龙君",
                _ => RealmThemes[Mathf.Clamp(realm, 0, RealmThemes.Length - 1)].Name + " · 妖魔"
            };
        }

        /// <summary>
        /// 使用预烘焙的 TemplateCutout 材质创建带透明裁剪的 HD-2D 纸片人材质（打包永不丢失 Shader）。
        /// </summary>
        public Material CreateBillboardMaterial(string key, int poseIndex = 0, bool isGrid2x2 = true)
        {
            var tex = GetTexture(key);
            var mat = ShushanPalette.CreateCutout(tex, Color.white);
            SetAtlasPose(mat, poseIndex, isGrid2x2);
            return mat;
        }

        public static void SetAtlasPose(Material mat, int poseIndex, bool isGrid2x2 = true)
        {
            if (mat == null) return;
            if (!isGrid2x2)
            {
                mat.SetTextureScale("_BaseMap", Vector2.one);
                mat.SetTextureOffset("_BaseMap", Vector2.zero);
                return;
            }
            int col = poseIndex % 2;
            int rowTopDown = (poseIndex / 2) % 2;
            // Unity UV 原点在左下，2x2 上排对应 y = 0.5，下排对应 y = 0.0
            float u = col * 0.5f + 0.01f;
            float v = (rowTopDown == 0 ? 0.5f : 0.0f) + 0.01f;
            mat.SetTextureScale("_BaseMap", new Vector2(0.48f, 0.48f));
            mat.SetTextureOffset("_BaseMap", new Vector2(u, v));
        }
    }
}
