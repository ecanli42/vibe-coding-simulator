using System;

namespace IsiIletimiFVM;

/// <summary>
/// Sağ uçtaki sınır şartı türü (v2).
/// </summary>
public enum SinirTipi
{
    SabitSicaklik,  // Dirichlet: T(L) = T_B
    Konveksiyon     // Robin: -k dT/dx = h (T - T∞)
}

/// <summary>
/// 1 boyutlu kararlı hal ısı iletimi problemi için fiziksel ve sayısal parametreler.
/// </summary>
public class FvmParametreleri
{
    public SinirTipi SagSinirTipi { get; set; } = SinirTipi.SabitSicaklik;
    public double KonveksiyonH { get; set; } = 500.0;       // Isı taşınım katsayısı h [W/(m²·K)]
    public double OrtamSicakligi { get; set; } = 25.0;      // Ortam (akışkan) sıcaklığı T∞ [°C]

    public double UzunlukL { get; set; } = 0.5;             // Çubuk boyu [m]
    public double IsiIletimK { get; set; } = 50.0;          // Isıl iletkenlik [W/(m·K)]
    public double IcIsiUretimiQ { get; set; } = 100000.0;   // Birim hacimde ısı üretimi q''' [W/m³]
    public double SolSicaklikTA { get; set; } = 100.0;      // Sol sınır sıcaklığı T_A [°C]
    public double SagSicaklikTB { get; set; } = 200.0;      // Sağ sınır sıcaklığı T_B [°C]
    public int HucreSayisiN { get; set; } = 10;             // Kontrol hacmi sayısı N
    public double Tolerans { get; set; } = 1e-6;            // Yakınsama kriteri [°C]
    public int MaxIterasyon { get; set; } = 10000;          // Emniyet sınırı
}

/// <summary>
/// FVM çözücüsünün döndürdüğü sayısal ve analitik sonuç paketi.
/// </summary>
public class FvmSonucu
{
    public double[] Konumlar { get; set; } = Array.Empty<double>();
    public double[] SayisalSicakliklar { get; set; } = Array.Empty<double>();
    public double[] AnalitikSicakliklar { get; set; } = Array.Empty<double>();
    public int IterasyonSayisi { get; set; }
    public double SonMaxHata { get; set; }
    public bool YakinsadiMi { get; set; }
}

/// <summary>
/// 1 Boyutlu Kararlı Hal Isı İletimi için Sonlu Hacimler Yöntemi (FVM) çözücüsü.
/// Denklem: d/dx(k * dT/dx) + q''' = 0
/// </summary>
public static class FvmCozucu
{
    public static FvmSonucu Coz(FvmParametreleri p)
    {
        if (p.HucreSayisiN < 3)
        {
            throw new ArgumentException("Kontrol hacmi sayısı en az 3 olmalıdır.", nameof(p));
        }

        int n = p.HucreSayisiN;
        double dx = p.UzunlukL / n;
        double iletimKatsayisi = p.IsiIletimK / dx;
        double kaynakTerimi = p.IcIsiUretimiQ * dx;

        double[] konumlar = new double[n];
        double[] t = new double[n];
        double[] analitik = new double[n];

        // Başlangıç tahmini: sınır sıcaklıklarının ortalaması
        double baslangicT = (p.SolSicaklikTA + p.SagSicaklikTB) / 2.0;
        for (int i = 0; i < n; i++)
        {
            konumlar[i] = (i + 0.5) * dx;
            t[i] = baslangicT;
            analitik[i] = AnalitikSicaklik(konumlar[i], p);
        }

        int iterasyon = 0;
        double maxFark = double.MaxValue;
        bool yakinsadi = false;

        // Gauss-Seidel iteratif çözüm döngüsü
        while (iterasyon < p.MaxIterasyon)
        {
            maxFark = 0.0;

            for (int i = 0; i < n; i++)
            {
                double eskiT = t[i];
                double yeniT;

                if (i == 0)
                {
                    // Sol sınır hücresi (sabit sıcaklık T_A, yarı-hücre mesafesi dx/2)
                    double aE = iletimKatsayisi;
                    double sP = -2.0 * iletimKatsayisi;
                    double aP = aE - sP;
                    double sU = (2.0 * iletimKatsayisi * p.SolSicaklikTA) + kaynakTerimi;
                    yeniT = (aE * t[i + 1] + sU) / aP;
                }
                else if (i == n - 1 && p.SagSinirTipi == SinirTipi.Konveksiyon)
                {
                    // Sağ sınır hücresi (konveksiyon): hücre merkezinden akışkana seri ısıl direnç
                    // R = dx/(2k) + 1/h  ->  U = 1/R
                    double aW = iletimKatsayisi;
                    double u = 1.0 / (dx / (2.0 * p.IsiIletimK) + 1.0 / p.KonveksiyonH);
                    double aP = aW + u;
                    double sU = (u * p.OrtamSicakligi) + kaynakTerimi;
                    yeniT = (aW * t[i - 1] + sU) / aP;
                }
                else if (i == n - 1)
                {
                    // Sağ sınır hücresi (sabit sıcaklık T_B, yarı-hücre mesafesi dx/2)
                    double aW = iletimKatsayisi;
                    double sP = -2.0 * iletimKatsayisi;
                    double aP = aW - sP;
                    double sU = (2.0 * iletimKatsayisi * p.SagSicaklikTB) + kaynakTerimi;
                    yeniT = (aW * t[i - 1] + sU) / aP;
                }
                else
                {
                    // İç kontrol hacimleri
                    double aW = iletimKatsayisi;
                    double aE = iletimKatsayisi;
                    double aP = aW + aE;
                    yeniT = (aW * t[i - 1] + aE * t[i + 1] + kaynakTerimi) / aP;
                }

                t[i] = yeniT;
                double fark = Math.Abs(yeniT - eskiT);
                if (fark > maxFark)
                {
                    maxFark = fark;
                }
            }

            iterasyon++;
            if (maxFark < p.Tolerans)
            {
                yakinsadi = true;
                break;
            }
        }

        return new FvmSonucu
        {
            Konumlar = konumlar,
            SayisalSicakliklar = t,
            AnalitikSicakliklar = analitik,
            IterasyonSayisi = iterasyon,
            SonMaxHata = maxFark,
            YakinsadiMi = yakinsadi
        };
    }

    /// <summary>
    /// Sabit k ve düzgün iç ısı üretimi q''' için analitik çözüm:
    /// T(x) = T_A + C1 * x - (q'''/(2*k)) * x^2
    /// Sabit sıcaklık: C1 = (T_B - T_A)/L + q'''*L/(2*k)
    /// Konveksiyon   : C1 = [q'''*L - h*(T_A - T∞ - q'''*L²/(2k))] / (k + h*L)
    /// </summary>
    public static double AnalitikSicaklik(double x, FvmParametreleri p)
    {
        double q = p.IcIsiUretimiQ;
        double k = p.IsiIletimK;
        double L = p.UzunlukL;
        double egim;

        if (p.SagSinirTipi == SinirTipi.Konveksiyon)
        {
            double h = p.KonveksiyonH;
            egim = (q * L - h * (p.SolSicaklikTA - p.OrtamSicakligi - q * L * L / (2.0 * k))) / (k + h * L);
        }
        else
        {
            egim = ((p.SagSicaklikTB - p.SolSicaklikTA) / L) + (q * L) / (2.0 * k);
        }

        double parabol = (q / (2.0 * k)) * x * x;
        return p.SolSicaklikTA + egim * x - parabol;
    }
}
