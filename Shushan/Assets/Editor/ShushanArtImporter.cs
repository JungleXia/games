using UnityEditor;

/// <summary>
/// 自动配置 Assets/Resources/Art 下的手绘水墨 PNG 导入参数（透明通道、双线性过滤、地砖 Repeat 贴图）。
/// </summary>
public sealed class ShushanArtImporter : AssetPostprocessor
{
    void OnPreprocessTexture()
    {
        if (!assetPath.Replace('\\', '/').Contains("Assets/Resources/Art/")) return;
        var importer = (TextureImporter)assetImporter;
        importer.textureType = TextureImporterType.Default;
        importer.sRGBTexture = true;
        importer.alphaIsTransparency = true;
        importer.mipmapEnabled = true;
        importer.maxTextureSize = 1024;
        importer.textureCompression = TextureImporterCompression.Compressed;
        bool tiled = assetPath.Contains("-material");
        importer.wrapMode = tiled ? UnityEngine.TextureWrapMode.Repeat : UnityEngine.TextureWrapMode.Clamp;
    }
}
