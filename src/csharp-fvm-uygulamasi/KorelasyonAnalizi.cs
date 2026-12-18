using System;

namespace IsiIletimiFVM;

/// <summary>
/// İki veri dizisi arasındaki istatistiksel uyum ve hata metrikleri.
/// </summary>
public class KorelasyonSonucu
{
    public double PearsonR { get; set; }
    public double R2 { get; set; }
    public double RMSE { get; set; }
    public double MAE { get; set; }
    public double MaksMutlakHata { get; set; }
}

/// <summary>
/// Pearson korelasyon katsayısı (r), R², RMSE ve MAE hesaplamaları.
/// Ders kapsamındaki temel for döngüleriyle açık biçimde yazılmıştır.
/// </summary>
public static class KorelasyonAnalizi
{
    public static KorelasyonSonucu Hesapla(double[] x, double[] y)
    {
        if (x.Length != y.Length || x.Length == 0)
        {
            throw new ArgumentException("Diziler aynı uzunlukta ve boş olmamalıdır.");
        }

        int n = x.Length;
        double toplamX = 0.0;
        double toplamY = 0.0;

        for (int i = 0; i < n; i++)
        {
            toplamX += x[i];
            toplamY += y[i];
        }

        double ortX = toplamX / n;
        double ortY = toplamY / n;

        double pay = 0.0;
        double kareToplamX = 0.0;
        double kareToplamY = 0.0;
        double hataKareToplam = 0.0;
        double mutlakHataToplam = 0.0;
        double maksHata = 0.0;

        for (int i = 0; i < n; i++)
        {
            double dx = x[i] - ortX;
            double dy = y[i] - ortY;
            pay += dx * dy;
            kareToplamX += dx * dx;
            kareToplamY += dy * dy;

            double fark = Math.Abs(x[i] - y[i]);
            hataKareToplam += fark * fark;
            mutlakHataToplam += fark;
            if (fark > maksHata)
            {
                maksHata = fark;
            }
        }

        double payda = Math.Sqrt(kareToplamX * kareToplamY);
        double r = payda > 1e-12 ? pay / payda : 0.0;

        return new KorelasyonSonucu
        {
            PearsonR = r,
            R2 = r * r,
            RMSE = Math.Sqrt(hataKareToplam / n),
            MAE = mutlakHataToplam / n,
            MaksMutlakHata = maksHata
        };
    }
}
