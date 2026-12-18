using System;

namespace IsiIletimiFVM;

/// <summary>
/// v2: Harici test kütüphanesi (NuGet) kullanmadan yazılmış basit doğrulama testleri.
/// Çalıştırma: dotnet run --project csharp-fvm-uygulamasi -- --test
/// Amaç: Yapay zekânın yazdığı kodu "çalışıyor gibi görünüyor" diye değil,
/// fiziksel ve matematiksel ölçütlerle kontrol etmek.
/// </summary>
public static class Dogrulama
{
    private static int basarili = 0;
    private static int basarisiz = 0;

    public static int TumTestleriCalistir()
    {
        basarili = 0;
        basarisiz = 0;

        Console.WriteLine("=== v2 DOĞRULAMA TESTLERİ (NuGet'siz) ===\n");

        Test1_SabitSinirAnalitikUyum();
        Test2_AgInceldikceHataAzalir();
        Test3_EnerjiDengesi(SinirTipi.SabitSicaklik);
        Test3_EnerjiDengesi(SinirTipi.Konveksiyon);
        Test4_KonveksiyonAnalitikUyum();
        Test5_CokBuyukHSabitSicaklikGibiDavranir();
        Test6_KorelasyonUcDegerler();

        Console.WriteLine($"\nSONUÇ: {basarili} başarılı, {basarisiz} başarısız.");
        return basarisiz == 0 ? 0 : 1;
    }

    private static void Kontrol(string ad, bool kosul, string ayrinti)
    {
        if (kosul)
        {
            basarili++;
            Console.WriteLine($"[GEÇTİ ] {ad} -> {ayrinti}");
        }
        else
        {
            basarisiz++;
            Console.WriteLine($"[KALDI ] {ad} -> {ayrinti}");
        }
    }

    private static double MaksFark(double[] a, double[] b)
    {
        double maks = 0.0;
        for (int i = 0; i < a.Length; i++)
        {
            double fark = Math.Abs(a[i] - b[i]);
            if (fark > maks)
            {
                maks = fark;
            }
        }
        return maks;
    }

    // 1) Varsayılan çelik çubuk: FVM, analitik çözümle 1 °C içinde örtüşmeli
    //    (sıcaklık aralığı ~125 °C olduğundan bu %1'den küçük bir hatadır).
    private static void Test1_SabitSinirAnalitikUyum()
    {
        var p = new FvmParametreleri();
        FvmSonucu s = FvmCozucu.Coz(p);
        double hata = MaksFark(s.SayisalSicakliklar, s.AnalitikSicakliklar);
        Kontrol("Sabit sınır: FVM ≈ Analitik", s.YakinsadiMi && hata < 1.0,
            $"maks |fark| = {hata:F4} °C, {s.IterasyonSayisi} iterasyon");
    }

    // 2) Ağ (mesh) bağımsızlığı: N iki katına çıkınca hata ~4 kat azalmalı.
    //    Hata ∝ Δx² olduğu için yöntem "ikinci mertebe doğruluktadır" denir.
    private static void Test2_AgInceldikceHataAzalir()
    {
        var p10 = new FvmParametreleri { HucreSayisiN = 10 };
        var p20 = new FvmParametreleri { HucreSayisiN = 20 };
        FvmSonucu s10 = FvmCozucu.Coz(p10);
        double h10 = MaksFark(s10.SayisalSicakliklar, s10.AnalitikSicakliklar);
        FvmSonucu s20 = FvmCozucu.Coz(p20);
        double h20 = MaksFark(s20.SayisalSicakliklar, s20.AnalitikSicakliklar);
        double oran = h20 > 1e-12 ? h10 / h20 : double.PositiveInfinity;
        Kontrol("Ağ inceldikçe hata azalır (2. mertebe)", oran > 3.5,
            $"N=10: {h10:F4} °C, N=20: {h20:F4} °C, oran = {oran:F2} (beklenen ≈ 4)");
    }

    // 3) Enerji korunumu: üretilen ısı (q'''·L) = iki uçtan çıkan ısı akıları toplamı.
    private static void Test3_EnerjiDengesi(SinirTipi tip)
    {
        var p = new FvmParametreleri { SagSinirTipi = tip, Tolerans = 1e-9, MaxIterasyon = 200000 };
        FvmSonucu s = FvmCozucu.Coz(p);
        int n = p.HucreSayisiN;
        double dx = p.UzunlukL / n;

        double uretilen = p.IcIsiUretimiQ * p.UzunlukL; // W/m²
        double solAki = (2.0 * p.IsiIletimK / dx) * (s.SayisalSicakliklar[0] - p.SolSicaklikTA);
        double sagAki;
        if (tip == SinirTipi.Konveksiyon)
        {
            double u = 1.0 / (dx / (2.0 * p.IsiIletimK) + 1.0 / p.KonveksiyonH);
            sagAki = u * (s.SayisalSicakliklar[n - 1] - p.OrtamSicakligi);
        }
        else
        {
            sagAki = (2.0 * p.IsiIletimK / dx) * (s.SayisalSicakliklar[n - 1] - p.SagSicaklikTB);
        }

        double bagilHata = Math.Abs(uretilen - (solAki + sagAki)) / uretilen;
        Kontrol($"Enerji dengesi ({tip})", bagilHata < 1e-4,
            $"üretilen = {uretilen:F1} W/m², çıkan = {solAki + sagAki:F1} W/m², bağıl hata = {bagilHata:E2}");
    }

    // 4) Konveksiyon sınırında FVM, analitik çözümle 1 °C içinde örtüşmeli.
    private static void Test4_KonveksiyonAnalitikUyum()
    {
        var p = new FvmParametreleri { SagSinirTipi = SinirTipi.Konveksiyon, HucreSayisiN = 20 };
        FvmSonucu s = FvmCozucu.Coz(p);
        double hata = MaksFark(s.SayisalSicakliklar, s.AnalitikSicakliklar);
        Kontrol("Konveksiyon: FVM ≈ Analitik", s.YakinsadiMi && hata < 1.0,
            $"h = {p.KonveksiyonH} W/(m²·K), T∞ = {p.OrtamSicakligi} °C, maks |fark| = {hata:F4} °C");
    }

    // 5) h → ∞ iken konveksiyon sınırı, T_B = T∞ olan sabit sıcaklık sınırına yaklaşmalı.
    private static void Test5_CokBuyukHSabitSicaklikGibiDavranir()
    {
        var konv = new FvmParametreleri { SagSinirTipi = SinirTipi.Konveksiyon, KonveksiyonH = 1e9, OrtamSicakligi = 200.0 };
        var sabit = new FvmParametreleri { SagSicaklikTB = 200.0 };
        double fark = MaksFark(FvmCozucu.Coz(konv).SayisalSicakliklar, FvmCozucu.Coz(sabit).SayisalSicakliklar);
        Kontrol("h → ∞ limiti = sabit sıcaklık", fark < 0.01, $"maks |fark| = {fark:E2} °C");
    }

    // 6) Korelasyon modülü: aynı diziler r = 1, ters doğrusal diziler r = -1.
    private static void Test6_KorelasyonUcDegerler()
    {
        double[] a = { 1, 2, 3, 4, 5 };
        double[] b = { 10, 8, 6, 4, 2 };
        KorelasyonSonucu ayni = KorelasyonAnalizi.Hesapla(a, a);
        KorelasyonSonucu ters = KorelasyonAnalizi.Hesapla(a, b);
        bool tamam = Math.Abs(ayni.PearsonR - 1.0) < 1e-12 && ayni.RMSE < 1e-12 && Math.Abs(ters.PearsonR + 1.0) < 1e-12;
        Kontrol("Pearson r uç değerleri", tamam, $"r(a,a) = {ayni.PearsonR:F6}, r(a,ters) = {ters.PearsonR:F6}");
    }
}
