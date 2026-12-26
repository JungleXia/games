using UnityEngine;

namespace Shushan3D
{
    /// <summary>
    /// 《万剑仙劫》Unity URP 唯一色板与预烘焙材质工厂。
    /// 所有运行时材质均从 Assets/Resources/ShushanMats/ 下的预烘焙模板实例化，
    /// 彻底杜绝 Standalone 打包后 Shader.Find 返回 null 导致特效消失的问题。
    /// </summary>
    public static class ShushanPalette
    {
        public static readonly Color ValleyMist   = Hex("#BCD3C6");
        public static readonly Color MossFloor    = Hex("#6F8B6D");
        public static readonly Color StreamJade   = Hex("#458F8E");
        public static readonly Color MountainNear = Hex("#3F5E55");
        public static readonly Color MountainFar  = Hex("#719489");
        public static readonly Color RobeAzure    = Hex("#366872");
        public static readonly Color XuanPaper    = Hex("#F2EBD5");
        public static readonly Color SwordGold    = Hex("#FFD978");
        public static readonly Color SpiritCyan   = Hex("#72F5DC");
        public static readonly Color LightningHue = Hex("#C99CFF");
        public static readonly Color CinnabarWarn = Hex("#E3523B");
        public static readonly Color CloseRed     = Hex("#B8322A");
        public static readonly Color InkAbyss     = Hex("#132624");
        public static readonly Color SunWarm      = Hex("#FFE6B5");
        public static readonly Color StoneDark    = Hex("#41524E");

        static Material tplLit, tplCutout, tplAdditive, tplAlpha;

        public static Color Hex(string hex)
        {
            ColorUtility.TryParseHtmlString(hex, out var c);
            return c;
        }

        static Material LoadTemplate(ref Material cache, string name, string fallbackShader)
        {
            if (cache != null) return cache;
            cache = Resources.Load<Material>("ShushanMats/" + name);
            if (cache == null)
            {
                var shader = Shader.Find(fallbackShader) ?? Shader.Find("Sprites/Default");
                if (shader != null) cache = new Material(shader);
            }
            return cache;
        }

        public static Material CreateUrpLit(Color color, float smoothness = 0.08f, Color? emission = null)
        {
            var baseMat = LoadTemplate(ref tplLit, "TemplateLit", "Universal Render Pipeline/Lit");
            var mat = new Material(baseMat);
            mat.SetColor("_BaseColor", color);
            if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", smoothness);
            if (emission.HasValue && mat.HasProperty("_EmissionColor"))
            {
                mat.EnableKeyword("_EMISSION");
                mat.SetColor("_EmissionColor", emission.Value);
            }
            return mat;
        }

        public static Material CreateCutout(Texture2D tex, Color tint)
        {
            var baseMat = LoadTemplate(ref tplCutout, "TemplateCutout", "Universal Render Pipeline/Unlit");
            var mat = new Material(baseMat);
            if (tex != null) mat.SetTexture("_BaseMap", tex);
            mat.SetColor("_BaseColor", tint);
            return mat;
        }

        public static Material CreateAdditive(Color color, float alpha = 0.7f, Texture2D tex = null)
        {
            var baseMat = LoadTemplate(ref tplAdditive, "TemplateAdditive", "Universal Render Pipeline/Particles/Unlit");
            var mat = new Material(baseMat);
            var c = new Color(color.r, color.g, color.b, alpha);
            if (mat.HasProperty("_BaseColor")) mat.SetColor("_BaseColor", c);
            if (mat.HasProperty("_Color")) mat.SetColor("_Color", c);
            if (tex != null && mat.HasProperty("_BaseMap")) mat.SetTexture("_BaseMap", tex);
            return mat;
        }

        public static Material CreateAlpha(Color color, float alpha = 0.5f, Texture2D tex = null)
        {
            var baseMat = LoadTemplate(ref tplAlpha, "TemplateAlpha", "Universal Render Pipeline/Particles/Unlit");
            var mat = new Material(baseMat);
            var c = new Color(color.r, color.g, color.b, alpha);
            if (mat.HasProperty("_BaseColor")) mat.SetColor("_BaseColor", c);
            if (mat.HasProperty("_Color")) mat.SetColor("_Color", c);
            if (tex != null && mat.HasProperty("_BaseMap")) mat.SetTexture("_BaseMap", tex);
            return mat;
        }

        /// <summary>生成柔和径向发光贴图（粒子与剑尖星芒用）。</summary>
        public static Texture2D MakeSoftGlowTex()
        {
            const int s = 64;
            var tex = new Texture2D(s, s, TextureFormat.RGBA32, false);
            float half = (s - 1) * 0.5f;
            for (int y = 0; y < s; y++)
            {
                for (int x = 0; x < s; x++)
                {
                    float d = Mathf.Sqrt((x - half) * (x - half) + (y - half) * (y - half)) / half;
                    float a = Mathf.Clamp01(1f - d);
                    a = a * a * a;
                    tex.SetPixel(x, y, new Color(1f, 1f, 1f, a));
                }
            }
            tex.Apply();
            return tex;
        }

        /// <summary>生成锐利空心发光法环贴图（护体金环、冲击波、地面八卦阵盘用）。</summary>
        public static Texture2D MakeRuneRingTex(bool withSpokes = true)
        {
            const int s = 256;
            var tex = new Texture2D(s, s, TextureFormat.RGBA32, false);
            float half = (s - 1) * 0.5f;
            for (int y = 0; y < s; y++)
            {
                for (int x = 0; x < s; x++)
                {
                    float dx = (x - half) / half;
                    float dy = (y - half) / half;
                    float r = Mathf.Sqrt(dx * dx + dy * dy);
                    float outerRing = Mathf.Exp(-Mathf.Pow((r - 0.88f) * 18f, 2f));
                    float innerRing = Mathf.Exp(-Mathf.Pow((r - 0.72f) * 22f, 2f)) * 0.8f;
                    float spoke = 0f;
                    if (withSpokes && r > 0.71f && r < 0.89f)
                    {
                        float ang = Mathf.Atan2(dy, dx);
                        float sector = Mathf.Abs(Mathf.Sin(ang * 4f));
                        spoke = Mathf.Pow(sector, 16f) * 0.85f;
                    }
                    float a = Mathf.Clamp01(outerRing + innerRing + spoke);
                    tex.SetPixel(x, y, new Color(1f, 1f, 1f, a));
                }
            }
            tex.Apply();
            return tex;
        }
    }
}
