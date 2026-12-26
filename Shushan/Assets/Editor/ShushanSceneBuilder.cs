using System;
using System.IO;
using Shushan3D;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

public static class ShushanSceneBuilder
{
    const string Folder = "Assets/Shushan3D";
    const string MatsFolder = "Assets/Resources/ShushanMats";
    const string ScenePath = Folder + "/MainStage.unity";

    [MenuItem("蜀山/打开千关仿3D主战场")]
    public static void OpenMainStage()
    {
        if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
        EnsureScene(true);
        EditorSceneManager.OpenScene(ScenePath);
    }

    public static void RebuildMainStage() => EnsureScene(true);

    public static void EnsureScene() => EnsureScene(false);

    static void EnsureFolder(string path)
    {
        var parts = path.Split('/');
        string cur = parts[0];
        for (int i = 1; i < parts.Length; i++)
        {
            string next = cur + "/" + parts[i];
            if (!AssetDatabase.IsValidFolder(next)) AssetDatabase.CreateFolder(cur, parts[i]);
            cur = next;
        }
    }

    static void BakeTemplateMaterials()
    {
        EnsureFolder(MatsFolder);

        // 1. 不透明 Lit 材质模板（地砖、溪水、远山、石灯、飞剑本体）
        SaveMat("TemplateLit", () =>
        {
            var m = new Material(Shader.Find("Universal Render Pipeline/Lit"));
            m.SetColor("_BaseColor", Color.white);
            m.SetFloat("_Smoothness", 0.08f);
            return m;
        });

        // 2. 透明裁剪 Cutout 材质模板（所有 HD-2D 手绘水墨纸片立绘与古松）
        SaveMat("TemplateCutout", () =>
        {
            var m = new Material(Shader.Find("Universal Render Pipeline/Unlit"));
            m.SetColor("_BaseColor", Color.white);
            m.SetFloat("_Surface", 0f);
            m.SetFloat("_AlphaClip", 1f);
            m.SetFloat("_Cutoff", 0.25f);
            m.EnableKeyword("_ALPHATEST_ON");
            m.SetFloat("_Cull", 0f); // 双面渲染
            m.renderQueue = (int)RenderQueue.AlphaTest;
            return m;
        });

        // 3. 叠加发光 Additive 材质模板（剑光拖尾、粒子剑花、金光护体、八卦法环、施法光柱、雷电）
        SaveMat("TemplateAdditive", () =>
        {
            var shader = Shader.Find("Universal Render Pipeline/Particles/Unlit") ?? Shader.Find("Universal Render Pipeline/Unlit");
            var m = new Material(shader);
            m.SetColor("_BaseColor", Color.white);
            m.SetFloat("_Surface", 1f);
            m.SetFloat("_Blend", 2f); // Additive
            m.SetInt("_SrcBlend", (int)BlendMode.SrcAlpha);
            m.SetInt("_DstBlend", (int)BlendMode.One);
            m.SetInt("_ZWrite", 0);
            m.SetFloat("_Cull", 0f);
            m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            m.EnableKeyword("_BLENDMODE_ADD");
            m.renderQueue = (int)RenderQueue.Transparent;
            return m;
        });

        // 4. 柔和透明 Alpha 材质模板（地面投影、山岚雾气）
        SaveMat("TemplateAlpha", () =>
        {
            var shader = Shader.Find("Universal Render Pipeline/Particles/Unlit") ?? Shader.Find("Universal Render Pipeline/Unlit");
            var m = new Material(shader);
            m.SetColor("_BaseColor", new Color(0.08f, 0.14f, 0.13f, 0.45f));
            m.SetFloat("_Surface", 1f);
            m.SetFloat("_Blend", 0f); // Alpha
            m.SetInt("_SrcBlend", (int)BlendMode.SrcAlpha);
            m.SetInt("_DstBlend", (int)BlendMode.OneMinusSrcAlpha);
            m.SetInt("_ZWrite", 0);
            m.SetFloat("_Cull", 0f);
            m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            m.renderQueue = (int)RenderQueue.Transparent;
            return m;
        });
    }

    static void SaveMat(string name, Func<Material> factory)
    {
        string path = MatsFolder + "/" + name + ".mat";
        if (AssetDatabase.LoadAssetAtPath<Material>(path) != null)
            AssetDatabase.DeleteAsset(path);
        var mat = factory();
        AssetDatabase.CreateAsset(mat, path);
    }

    public static void EnsureScene(bool forceRecreate)
    {
        EnsureFolder(Folder);
        BakeTemplateMaterials();

        // 默认 9:16 竖屏窗口启动（自带 Windows 标题栏与关闭按钮，可拖拽缩放）
        PlayerSettings.productName = "万剑仙劫 3D";
        PlayerSettings.fullScreenMode = FullScreenMode.Windowed;
        PlayerSettings.defaultScreenWidth = 540;
        PlayerSettings.defaultScreenHeight = 960;
        PlayerSettings.resizableWindow = true;
        PlayerSettings.runInBackground = true;

        string rendererPath = Folder + "/ShushanRenderer.asset";
        var rendererData = AssetDatabase.LoadAssetAtPath<UniversalRendererData>(rendererPath);
        if (rendererData == null)
        {
            rendererData = ScriptableObject.CreateInstance<UniversalRendererData>();
            AssetDatabase.CreateAsset(rendererData, rendererPath);
        }

        string pipelinePath = Folder + "/ShushanURP.asset";
        var pipeline = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(pipelinePath);
        if (pipeline == null)
        {
            pipeline = UniversalRenderPipelineAsset.Create(rendererData);
            AssetDatabase.CreateAsset(pipeline, pipelinePath);
        }
        pipeline.supportsHDR = true;
        EditorUtility.SetDirty(pipeline);
        GraphicsSettings.defaultRenderPipeline = pipeline;
        QualitySettings.renderPipeline = pipeline;

        string volumePath = Folder + "/ShushanVolumeProfile.asset";
        var profile = AssetDatabase.LoadAssetAtPath<VolumeProfile>(volumePath);
        if (profile == null)
        {
            profile = ScriptableObject.CreateInstance<VolumeProfile>();
            AssetDatabase.CreateAsset(profile, volumePath);
        }
        if (!profile.TryGet<Bloom>(out var bloom)) bloom = profile.Add<Bloom>(true);
        bloom.active = true;
        bloom.threshold.Override(0.88f);
        bloom.intensity.Override(0.82f);
        bloom.scatter.Override(0.68f);

        if (!profile.TryGet<Tonemapping>(out var tone)) tone = profile.Add<Tonemapping>(true);
        tone.active = true;
        tone.mode.Override(TonemappingMode.ACES);

        if (!profile.TryGet<Vignette>(out var vig)) vig = profile.Add<Vignette>(true);
        vig.active = true;
        vig.intensity.Override(0.22f);
        vig.smoothness.Override(0.45f);
        EditorUtility.SetDirty(profile);

        if (forceRecreate || !File.Exists(ScenePath))
        {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            var camObj = new GameObject("主镜头", typeof(Camera), typeof(AudioListener));
            camObj.tag = "MainCamera";
            var cam = camObj.GetComponent<Camera>();
            cam.fieldOfView = 44f;
            cam.allowHDR = true;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = ShushanPalette.ValleyMist;
            cam.transform.position = new Vector3(1.2f, 13.6f, 24.8f);
            cam.transform.LookAt(new Vector3(0f, 1.5f, -1.6f));
            var camData = cam.GetUniversalAdditionalCameraData();
            camData.renderPostProcessing = true;

            var volumeObj = new GameObject("水墨后处理光晕", typeof(Volume));
            var vol = volumeObj.GetComponent<Volume>();
            vol.isGlobal = true;
            vol.sharedProfile = profile;

            var sun = new GameObject("山间天光", typeof(Light)).GetComponent<Light>();
            sun.type = LightType.Directional;
            sun.color = ShushanPalette.SunWarm;
            sun.intensity = 1.55f;
            sun.transform.rotation = Quaternion.Euler(46f, -32f, 0f);

            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = ShushanPalette.SunWarm;
            RenderSettings.ambientEquatorColor = ShushanPalette.ValleyMist;
            RenderSettings.ambientGroundColor = ShushanPalette.MountainNear;
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogColor = ShushanPalette.ValleyMist;
            RenderSettings.fogDensity = 0.011f;

            var stage = new GameObject("万剑仙劫·HD2D仿3D战场");
            stage.AddComponent<ShushanAudio>();
            stage.AddComponent<ShushanCampaignLoop>();
            stage.AddComponent<ShushanStage3D>();
            stage.AddComponent<ShushanHud>();

            if (!EditorSceneManager.SaveScene(scene, ScenePath)) throw new IOException("无法保存场景 " + ScenePath);
        }

        EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
        AssetDatabase.SaveAssets();
    }

    [MenuItem("蜀山/构建千关仿3D (Windows)")]
    public static void BuildWindows() => Build(BuildTarget.StandaloneWindows64, "Builds/Windows3D/Shushan3D.exe");

    [MenuItem("蜀山/构建千关仿3D (WebGL)")]
    public static void BuildWebGL() => Build(BuildTarget.WebGL, "Builds/WebGL3D");

    static void Build(BuildTarget target, string outputPath)
    {
        if (!Application.isBatchMode && !EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
        EnsureScene(true);
        Directory.CreateDirectory(Path.GetDirectoryName(outputPath) ?? "Builds");
        var report = BuildPipeline.BuildPlayer(new[] { ScenePath }, outputPath, target, BuildOptions.None);
        if (report.summary.result != BuildResult.Succeeded)
            throw new Exception("Unity 构建失败: " + report.summary.result);
    }
}
