using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

public static class DomainProject
{
    const string Folder = "Assets/FirstDomain";
    const string ScenePath = Folder + "/Emei.unity";

    [MenuItem("蜀山/打开峨眉首域")]
    public static void Open()
    {
        if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
        Prepare();
        EditorSceneManager.OpenScene(ScenePath);
    }

    static void Prepare()
    {
        if (!AssetDatabase.IsValidFolder(Folder)) AssetDatabase.CreateFolder("Assets","FirstDomain");
        string rendererPath = Folder + "/JadeRenderer.asset";
        var rendererData = AssetDatabase.LoadAssetAtPath<UniversalRendererData>(rendererPath);
        if (rendererData == null)
        {
            rendererData = ScriptableObject.CreateInstance<UniversalRendererData>();
            AssetDatabase.CreateAsset(rendererData, rendererPath);
        }
        string pipelinePath = Folder + "/JadePipeline.asset";
        var pipeline = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(pipelinePath);
        if (pipeline == null)
        {
            pipeline = UniversalRenderPipelineAsset.Create(rendererData);
            AssetDatabase.CreateAsset(pipeline,pipelinePath);
        }
        GraphicsSettings.defaultRenderPipeline = pipeline;
        QualitySettings.renderPipeline = pipeline;
        if (!File.Exists(ScenePath))
        {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
            var eye = new GameObject("山道视角",typeof(Camera));
            eye.tag = "MainCamera";
            eye.GetComponent<Camera>().backgroundColor = new Color(.74f,.84f,.79f);
            eye.GetComponent<Camera>().clearFlags = CameraClearFlags.SolidColor;
            var light = new GameObject("山间日照",typeof(Light)).GetComponent<Light>();
            light.type=LightType.Directional;
            light.transform.rotation=Quaternion.Euler(48,-35,0);
            RenderSettings.ambientLight = new Color(.64f,.74f,.68f);
            RenderSettings.fog=true;
            RenderSettings.fogColor=eye.GetComponent<Camera>().backgroundColor;
            RenderSettings.fogDensity=.005f;
            var world=new GameObject("峨眉云海").AddComponent<FirstDomain>();
            world.jade=Pigment("石青","#4EA8A1");
            world.ink=Pigment("黛青","#304946");
            world.gold=Pigment("鎏金","#D8B36A");
            world.cinnabar=Pigment("朱砂","#C84B31");
            if (!EditorSceneManager.SaveScene(scene,ScenePath)) throw new IOException(ScenePath);
        }
        EditorBuildSettings.scenes = new[] {new EditorBuildSettingsScene(ScenePath,true)};
        AssetDatabase.SaveAssets();
    }

    static Material Pigment(string name,string hex)
    {
        string path=Folder+"/"+name+".mat";
        var current=AssetDatabase.LoadAssetAtPath<Material>(path);
        if (current!=null) return current;
        var mat=new Material(Shader.Find("Universal Render Pipeline/Lit"));
        ColorUtility.TryParseHtmlString(hex,out var color);
        mat.SetColor("_BaseColor",color);
        mat.SetFloat("_Smoothness",.05f);
        AssetDatabase.CreateAsset(mat,path);
        return mat;
    }

    [MenuItem("蜀山/构建 Windows")]
    public static void Windows() => Build(BuildTarget.StandaloneWindows64,"Builds/Windows/Shushan.exe");
    [MenuItem("蜀山/构建 Android")]
    public static void Android() => Build(BuildTarget.Android,"Builds/Android/Shushan.apk");

    static void Build(BuildTarget target,string path)
    {
        if (!Application.isBatchMode && !EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
        Prepare();
        Directory.CreateDirectory(Path.GetDirectoryName(path));
        var report=BuildPipeline.BuildPlayer(new[]{ScenePath},path,target,BuildOptions.None);
        if (report.summary.result != BuildResult.Succeeded) throw new Exception("构建失败 "+report.summary.result);
    }
}
