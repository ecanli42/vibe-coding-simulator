using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;

namespace IsiIletimiFVM;

internal static class Program
{
    private static void Main(string[] args)
    {
        Console.OutputEncoding = Encoding.UTF8;

        Console.WriteLine("======================================================================");
        Console.WriteLine("  SELÇUK ÜNİVERSİTESİ TEKNOLOJİ FAKÜLTESİ - MAKİNE MÜHENDİSLİĞİ");
        Console.WriteLine("  Bilgisayar Programlama (13. Hafta): 1B Kararlı Hal Isı İletimi (FVM)");
        Console.WriteLine("======================================================================\n");

        // v2 komut satırı seçenekleri (birlikte kullanılabilir):
        //   --test        : Doğrulama testlerini çalıştırır ve çıkar
        //   --interaktif  : Parametreleri klavyeden sorar
        //   --konveksiyon : Sağ uçta sabit sıcaklık yerine konveksiyon (h, T∞) sınırı kullanır
        //   --csv         : Sonuçları Sonuclar/fvm_sonuclari.csv dosyasına yazar
        bool testModu = false;
        bool interaktif = false;
        bool konveksiyon = false;
        bool csvYaz = false;

        for (int i = 0; i < args.Length; i++)
        {
            string arguman = args[i].ToLowerInvariant();
            if (arguman == "--test") testModu = true;
            else if (arguman == "--interaktif") interaktif = true;
            else if (arguman == "--konveksiyon") konveksiyon = true;
            else if (arguman == "--csv") csvYaz = true;
            else Console.WriteLine($"[Uyarı] Bilinmeyen seçenek atlandı: {args[i]}");
        }

        if (testModu)
        {
            Environment.ExitCode = Dogrulama.TumTestleriCalistir();
            return;
        }

        var parametreler = new FvmParametreleri();
        if (konveksiyon)
        {
            parametreler.SagSinirTipi = SinirTipi.Konveksiyon;
        }

        if (interaktif)
        {
            ParametreleriKullanicidanAl(parametreler);
        }

        FvmSonucu sonuc = FvmCozucu.Coz(parametreler);
        // Deneysel ölçüm sabit sıcaklık sınırında alınmıştır; konveksiyonda karşılaştırma yapılmaz.
        double[]? deneysel = parametreler.SagSinirTipi == SinirTipi.SabitSicaklik
            ? DeneyselVeriYukle(parametreler.HucreSayisiN)
            : null;

        Console.WriteLine($"Çubuk Uzunluğu (L)      : {parametreler.UzunlukL.ToString("F3", CultureInfo.InvariantCulture)} m");
        Console.WriteLine($"Isıl İletkenlik (k)     : {parametreler.IsiIletimK.ToString("F1", CultureInfo.InvariantCulture)} W/(m·K)");
        Console.WriteLine($"İç Isı Üretimi (q''')   : {parametreler.IcIsiUretimiQ.ToString("N0", CultureInfo.InvariantCulture)} W/m³");
        if (parametreler.SagSinirTipi == SinirTipi.Konveksiyon)
        {
            Console.WriteLine($"Sınır Şartları          : T_A = {parametreler.SolSicaklikTA:F1} °C, sağ uç konveksiyon " +
                              $"(h = {parametreler.KonveksiyonH:F0} W/(m²·K), T∞ = {parametreler.OrtamSicakligi:F1} °C)");
        }
        else
        {
            Console.WriteLine($"Sınır Şartları          : T_A = {parametreler.SolSicaklikTA:F1} °C, T_B = {parametreler.SagSicaklikTB:F1} °C");
        }
        Console.WriteLine($"Kontrol Hacmi Sayısı (N): {parametreler.HucreSayisiN}");
        Console.WriteLine($"Yakınsama Durumu        : {(sonuc.YakinsadiMi ? "Yakınsadı" : "Maksimum iterasyona ulaşıldı")} " +
                          $"({sonuc.IterasyonSayisi} iterasyon, son maks. fark = {sonuc.SonMaxHata:E2} °C)\n");

        // Tablo çıktısı
        Console.WriteLine("Hücre |  x (m) |  FVM (°C) | Analitik (°C) | |Fark| (°C) | Deneysel (°C)");
        Console.WriteLine("------+--------+-----------+---------------+-------------+--------------");

        for (int i = 0; i < parametreler.HucreSayisiN; i++)
        {
            double fark = Math.Abs(sonuc.SayisalSicakliklar[i] - sonuc.AnalitikSicakliklar[i]);
            string deneyStr = deneysel != null
                ? deneysel[i].ToString("F2", CultureInfo.InvariantCulture).PadLeft(12)
                : "         ---";

            Console.WriteLine(
                $"{(i + 1),5} | {sonuc.Konumlar[i].ToString("F3", CultureInfo.InvariantCulture),6} | " +
                $"{sonuc.SayisalSicakliklar[i].ToString("F3", CultureInfo.InvariantCulture),9} | " +
                $"{sonuc.AnalitikSicakliklar[i].ToString("F3", CultureInfo.InvariantCulture),13} | " +
                $"{fark.ToString("F4", CultureInfo.InvariantCulture),11} | {deneyStr}");
        }

        // Korelasyon ve Hata Analizi
        KorelasyonSonucu analitikKorelasyon = KorelasyonAnalizi.Hesapla(sonuc.SayisalSicakliklar, sonuc.AnalitikSicakliklar);
        Console.WriteLine("\n--- DOĞRULAMA METRİKLERİ ---");
        Console.WriteLine($"[FVM vs. Analitik Çözüm]  Pearson r = {analitikKorelasyon.PearsonR:F6} | R² = {analitikKorelasyon.R2:F6} | " +
                          $"RMSE = {analitikKorelasyon.RMSE:F4} °C | Maks. Hata = {analitikKorelasyon.MaksMutlakHata:F4} °C");

        if (deneysel != null)
        {
            KorelasyonSonucu deneyselKorelasyon = KorelasyonAnalizi.Hesapla(sonuc.SayisalSicakliklar, deneysel);
            Console.WriteLine($"[FVM vs. Deneysel Ölçüm]  Pearson r = {deneyselKorelasyon.PearsonR:F6} | R² = {deneyselKorelasyon.R2:F6} | " +
                              $"RMSE = {deneyselKorelasyon.RMSE:F4} °C | MAE = {deneyselKorelasyon.MAE:F4} °C");
        }
        else if (parametreler.SagSinirTipi == SinirTipi.Konveksiyon)
        {
            Console.WriteLine("[Bilgi] Deneysel ölçüm sabit sıcaklık sınırında alındığı için konveksiyon modunda karşılaştırma atlandı.");
        }
        else
        {
            Console.WriteLine("[Bilgi] N != 10 olduğu için varsayılan 10 hücrelik deneysel CSV ile birebir karşılaştırma atlandı.");
        }

        if (csvYaz)
        {
            string csvYolu = SonuclariCsvYaz(sonuc);
            Console.WriteLine($"\n[CSV] Sonuçlar yazıldı: {csvYolu}");
        }

        // Basit ASCII Sıcaklık Profili Grafiği
        Console.WriteLine("\n--- 1B SICAKLIK DAĞILIMI (ASCII PROFİL) ---");
        double minT = double.MaxValue;
        double maxT = double.MinValue;
        for (int i = 0; i < sonuc.SayisalSicakliklar.Length; i++)
        {
            if (sonuc.SayisalSicakliklar[i] < minT) minT = sonuc.SayisalSicakliklar[i];
            if (sonuc.SayisalSicakliklar[i] > maxT) maxT = sonuc.SayisalSicakliklar[i];
        }

        double aralik = Math.Max(1.0, maxT - minT);
        for (int i = 0; i < sonuc.SayisalSicakliklar.Length; i++)
        {
            int barUzunlugu = 5 + (int)Math.Round(((sonuc.SayisalSicakliklar[i] - minT) / aralik) * 35.0);
            string bar = new string('#', barUzunlugu);
            Console.WriteLine($"H{(i + 1):00} ({sonuc.Konumlar[i]:F3} m): {bar,-41} {sonuc.SayisalSicakliklar[i]:F2} °C");
        }
    }

    private static double[]? DeneyselVeriYukle(int beklenenHucreSayisi)
    {
        string[] adayYollar =
        {
            Path.Combine(AppContext.BaseDirectory, "Veri", "deneysel_olcumler.csv"),
            Path.Combine(Directory.GetCurrentDirectory(), "Veri", "deneysel_olcumler.csv"),
            Path.Combine(Directory.GetCurrentDirectory(), "csharp-fvm-uygulamasi", "Veri", "deneysel_olcumler.csv")
        };

        string? bulunanYol = null;
        foreach (string yol in adayYollar)
        {
            if (File.Exists(yol))
            {
                bulunanYol = yol;
                break;
            }
        }

        if (bulunanYol == null)
        {
            return null;
        }

        var degerler = new List<double>();
        string[] satirlar = File.ReadAllLines(bulunanYol);

        for (int i = 1; i < satirlar.Length; i++)
        {
            string satir = satirlar[i].Trim();
            if (string.IsNullOrEmpty(satir))
            {
                continue;
            }

            string[] parcalar = satir.Split(',');
            if (parcalar.Length >= 3 &&
                double.TryParse(parcalar[2], NumberStyles.Float, CultureInfo.InvariantCulture, out double sicaklik))
            {
                degerler.Add(sicaklik);
            }
        }

        return degerler.Count == beklenenHucreSayisi ? degerler.ToArray() : null;
    }

    /// <summary>
    /// v2: Sonuç tablosunu Sonuclar/ klasörüne CSV olarak yazar.
    /// Not: Veri/ klasöründeki deneysel ölçümlerin üzerine ASLA yazılmaz (AGENTS.md, Yüksek Etki).
    /// </summary>
    private static string SonuclariCsvYaz(FvmSonucu sonuc)
    {
        string klasor = Path.Combine(Directory.GetCurrentDirectory(), "Sonuclar");
        Directory.CreateDirectory(klasor);
        string yol = Path.Combine(klasor, "fvm_sonuclari.csv");

        var sb = new StringBuilder();
        sb.AppendLine("HucreNo,Konum_m,FVM_C,Analitik_C,MutlakFark_C");
        for (int i = 0; i < sonuc.Konumlar.Length; i++)
        {
            double fark = Math.Abs(sonuc.SayisalSicakliklar[i] - sonuc.AnalitikSicakliklar[i]);
            sb.Append(i + 1).Append(',')
              .Append(sonuc.Konumlar[i].ToString("F4", CultureInfo.InvariantCulture)).Append(',')
              .Append(sonuc.SayisalSicakliklar[i].ToString("F4", CultureInfo.InvariantCulture)).Append(',')
              .Append(sonuc.AnalitikSicakliklar[i].ToString("F4", CultureInfo.InvariantCulture)).Append(',')
              .AppendLine(fark.ToString("F6", CultureInfo.InvariantCulture));
        }

        File.WriteAllText(yol, sb.ToString(), new UTF8Encoding(false));
        return yol;
    }

    private static void ParametreleriKullanicidanAl(FvmParametreleri p)
    {
        Console.WriteLine("Varsayılan değeri korumak için Enter tuşuna basabilirsiniz.\n");
        p.HucreSayisiN = IntOku($"Kontrol hacmi sayısı N [{p.HucreSayisiN}]: ", p.HucreSayisiN, 3, 100);
        p.IcIsiUretimiQ = DoubleOku($"İç ısı üretimi q''' (W/m³) [{p.IcIsiUretimiQ}]: ", p.IcIsiUretimiQ);
        p.SolSicaklikTA = DoubleOku($"Sol sınır sıcaklığı T_A (°C) [{p.SolSicaklikTA}]: ", p.SolSicaklikTA);

        if (p.SagSinirTipi == SinirTipi.Konveksiyon)
        {
            p.KonveksiyonH = DoubleOku($"Isı taşınım katsayısı h (W/(m²·K)) [{p.KonveksiyonH}]: ", p.KonveksiyonH);
            p.OrtamSicakligi = DoubleOku($"Ortam sıcaklığı T∞ (°C) [{p.OrtamSicakligi}]: ", p.OrtamSicakligi);
        }
        else
        {
            p.SagSicaklikTB = DoubleOku($"Sağ sınır sıcaklığı T_B (°C) [{p.SagSicaklikTB}]: ", p.SagSicaklikTB);
        }
        Console.WriteLine();
    }

    private static int IntOku(string etiket, int varsayilan, int min, int max)
    {
        Console.Write(etiket);
        string? girdi = Console.ReadLine();
        if (int.TryParse(girdi, out int deger) && deger >= min && deger <= max)
        {
            return deger;
        }
        return varsayilan;
    }

    private static double DoubleOku(string etiket, double varsayilan)
    {
        Console.Write(etiket);
        string? girdi = Console.ReadLine();
        if (!string.IsNullOrWhiteSpace(girdi) &&
            double.TryParse(girdi.Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out double deger))
        {
            return deger;
        }
        return varsayilan;
    }
}
