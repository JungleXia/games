using UnityEngine;

namespace Shushan3D
{
    /// <summary>
    /// 程序化仙侠音效合成器（剑鸣、金光护体钟磬、集火清啸、破招与灵宝入袋，零外部音频依赖）。
    /// </summary>
    [RequireComponent(typeof(AudioSource))]
    public sealed class ShushanAudio : MonoBehaviour
    {
        AudioSource source;
        AudioClip swordClip, guardClip, focusClip, counterClip, hitClip, lootClip;
        public bool Muted { get; private set; }

        void Awake()
        {
            source = GetComponent<AudioSource>();
            source.playOnAwake = false;
            source.spatialBlend = 0f;
            swordClip   = SynthSweep(0.16f, 1180f, 520f, 0.22f, true);
            guardClip   = SynthBell(0.45f, 440f, 660f, 0.28f);
            focusClip   = SynthSweep(0.32f, 520f, 1480f, 0.28f, false);
            counterClip = SynthBell(0.38f, 784f, 1176f, 0.32f);
            hitClip     = SynthNoiseHit(0.22f, 160f, 0.30f);
            lootClip    = SynthChime(0.42f, 880f, 1320f, 0.24f);
        }

        public void ToggleMute() => Muted = !Muted;
        public void PlaySword()   => Play(swordClip, Random.Range(0.94f, 1.08f), 0.55f);
        public void PlayGuard()   => Play(guardClip, 1.0f, 0.78f);
        public void PlayFocus()   => Play(focusClip, 1.0f, 0.72f);
        public void PlayCounter() => Play(counterClip, 1.04f, 0.85f);
        public void PlayHit()     => Play(hitClip, Random.Range(0.88f, 1.05f), 0.75f);
        public void PlayLoot()    => Play(lootClip, 1.0f, 0.75f);

        void Play(AudioClip clip, float pitch, float vol)
        {
            if (Muted || source == null || clip == null) return;
            source.pitch = pitch;
            source.PlayOneShot(clip, vol);
        }

        static AudioClip SynthSweep(float duration, float f0, float f1, float gain, bool metallic)
        {
            int sr = 22050, n = Mathf.RoundToInt(sr * duration);
            var data = new float[n];
            float phase = 0f;
            for (int i = 0; i < n; i++)
            {
                float u = i / (float)n;
                float freq = Mathf.Lerp(f0, f1, u * u);
                phase += 2f * Mathf.PI * freq / sr;
                float env = Mathf.Sin(Mathf.Min(1f, u * 6f) * Mathf.PI * 0.5f) * Mathf.Pow(1f - u, 1.8f);
                float wave = Mathf.Sin(phase) + (metallic ? 0.35f * Mathf.Sin(phase * 2.71f) : 0.25f * Mathf.Sin(phase * 2f));
                data[i] = wave * env * gain;
            }
            var clip = AudioClip.Create("sweep", n, 1, sr, false);
            clip.SetData(data, 0);
            return clip;
        }

        static AudioClip SynthBell(float duration, float f1, float f2, float gain)
        {
            int sr = 22050, n = Mathf.RoundToInt(sr * duration);
            var data = new float[n];
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)sr;
                float u = i / (float)n;
                float env = Mathf.Pow(1f - u, 2.2f);
                float w = Mathf.Sin(2f * Mathf.PI * f1 * t) * 0.65f + Mathf.Sin(2f * Mathf.PI * f2 * t) * 0.35f;
                data[i] = w * env * gain;
            }
            var clip = AudioClip.Create("bell", n, 1, sr, false);
            clip.SetData(data, 0);
            return clip;
        }

        static AudioClip SynthChime(float duration, float f1, float f2, float gain)
        {
            int sr = 22050, n = Mathf.RoundToInt(sr * duration);
            var data = new float[n];
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)sr;
                float u = i / (float)n;
                float freq = u < 0.4f ? f1 : f2;
                float localU = u < 0.4f ? u / 0.4f : (u - 0.4f) / 0.6f;
                float env = Mathf.Pow(1f - localU, 1.7f);
                data[i] = Mathf.Sin(2f * Mathf.PI * freq * t) * env * gain;
            }
            var clip = AudioClip.Create("chime", n, 1, sr, false);
            clip.SetData(data, 0);
            return clip;
        }

        static AudioClip SynthNoiseHit(float duration, float baseFreq, float gain)
        {
            int sr = 22050, n = Mathf.RoundToInt(sr * duration);
            var data = new float[n];
            uint rng = 2463534242u;
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)sr;
                float u = i / (float)n;
                rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5;
                float noise = ((rng & 0xFFFF) / 32768f) - 1f;
                float thud = Mathf.Sin(2f * Mathf.PI * baseFreq * (1f - u * 0.6f) * t);
                data[i] = (thud * 0.7f + noise * 0.3f) * Mathf.Pow(1f - u, 2.4f) * gain;
            }
            var clip = AudioClip.Create("hit", n, 1, sr, false);
            clip.SetData(data, 0);
            return clip;
        }
    }
}
