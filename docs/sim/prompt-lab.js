/* Prompt Atölyesi — kural tabanlı (heuristic) prompt puanlayıcı.
   Gerçek bir yapay zekâ DEĞİLDİR; eğitsel amaçlı anahtar kelime/regex kontrolleri yapar.
   Çevrimdışı çalışır: fetch yok, modül yok, harici kütüphane yok. */
(function () {
  "use strict";

  var STORAGE_KEY = "vibesim.promptlab.best.v5";

  /* ------------------------------------------------------------------ */
  /* Görev tanımları                                                     */
  /* ------------------------------------------------------------------ */
  var TASKS = [
    {
      id: "fvm",
      name: "1B FVM ısı iletimi çözücüsü (C#)",
      lang: /c#|c\s?sharp|csharp/,
      env: /\.net|dotnet|net\s?9|konsol|console|program\.cs|csproj/,
      phys: [
        /sonlu\s*hacim|\bfvm\b|finite\s*volume|kontrol\s*hacim|h[üu]cre|d[üu][ğg][üu]m/,
        /[ıi]s[ıi]\s*ilet|[ıi]s[ıi]\s*denklem|fourier|k[oö]nd[üu]ksiyon|conduction|\b1\s?[bd]\b|tek\s*boyutlu|bir\s*boyutlu|kararl[ıi]\s*h[aâ]l|steady|permanent/,
        /d2t|d²t|d\^2|denklem|[ıi]s[ıi]\s*[üu]retim|hacimsel|q'''|q\s*[′']{2,3}|enerji\s*dengesi/
      ],
      physTip: "Fiziksel modeli yaz: 1B kararlı hal ısı iletimi, sonlu hacim yöntemi, d/dx(k dT/dx) + q''' = 0 denklemi.",
      bc: [
        /s[ıi]n[ıi]r\s*[sş]art|s[ıi]n[ıi]r\s*ko[sş]ul|dirichlet|neumann|boundary|ba[sş]lang[ıi]ç\s*ko[sş]ul|yal[ıi]t[ıi]m|adyabatik|simetri/,
        /yar[ıi]m\s*h[üu]cre|dx\s*\/\s*2|yar[ıi]m\s*(kontrol|dx|ad[ıi]m)|s[ıi]n[ıi]r\s*d[üu][ğg][üu]m/,
        /t_?a\b|t_?b\b|sol\s*u[çc]|sa[ğg]\s*u[çc]|sol\s*s[ıi]n[ıi]r|sa[ğg]\s*s[ıi]n[ıi]r|iki\s*u[çc]|u[çc]lar/
      ],
      bcTip: "Sınır şartlarını yaz: sol uçta T_A, sağ uçta T_B (Dirichlet) ve sınır hücrelerinde yarım hücre (dx/2) kullanımı.",
      examples: {
        weak: "Merhaba, bana C# ile ısı iletimi problemi için bir kod yaz, güzel olsun. Sonuçları konsolda göster.",
        mid: "Sen bir makine mühendisisin. C# .NET 9.0 ile 1B kararlı hal ısı iletimi problemini sonlu hacim yöntemiyle çöz. Çubuk uzunluğu L = 0.5 m, iletim katsayısı k = 50 W/(m·K), sol uç 100 °C, sağ uç 200 °C olsun. Sonuçları konsolda tablo olarak yazdır.",
        strong: "Sen, Selçuk Üniversitesi Makine Mühendisliği 2. sınıf öğrencilerine ders anlatan deneyimli bir C# ve sayısal yöntemler eğitmenisin. Hedef kitle: programlamaya yeni başlayan mühendislik öğrencileri.\n\n" +
          "Görev: C# .NET 9.0 konsol uygulaması olarak 1B kararlı hal ısı iletimi denklemini sonlu hacim yöntemi (FVM) ile çöz: d/dx(k dT/dx) + q''' = 0.\n" +
          "Parametreler: L = 0.5 m, k = 50 W/(m·K), q''' = 100000 W/m³, N = 10 hücre.\n" +
          "Sınır şartları: sol uçta T_A = 100 °C, sağ uçta T_B = 200 °C (Dirichlet); sınır hücrelerinde yarım hücre (dx/2) mesafesi kullanılsın.\n" +
          "Algoritma: Doğrusal sistemi Gauss-Seidel iterasyonu ile çöz; for ve while döngüleri kullan, yakınsama toleransı 1e-6, maksimum iterasyon 10000 olsun. Harici NuGet paketi ve LINQ kullanma, yalnızca standart kütüphane.\n" +
          "Biçim: CultureInfo.InvariantCulture kullan, Console.OutputEncoding = UTF8 ayarla; sonuçları konsolda hizalı tablo olarak yazdır (x, T_FVM, T_analitik, hata).\n" +
          "Doğrulama: Analitik çözümle karşılaştır ve RMSE hesapla; test amacıyla N = 20 ile de çalıştır.\n" +
          "Güvenlik: Yalnızca BilgisayarProgramlama sandbox klasörü içinde çalış, dosya silmeden önce onay iste, proje dışına yazma."
      },
      tpl: {
        rol: "Rol ve hedef kitle: Sen, Makine Mühendisliği 2. sınıf öğrencilerine ders anlatan deneyimli bir C# ve sayısal yöntemler eğitmenisin.",
        dil: "Dil ve teknoloji: C# .NET 9.0 konsol uygulaması olarak yaz.",
        fiz: "Fiziksel model: 1B kararlı hal ısı iletimini sonlu hacim yöntemiyle (FVM) çöz: d/dx(k dT/dx) + q''' = 0.",
        sayi: "Parametreler: L = 0.5 m, k = 50 W/(m·K), q''' = 100000 W/m³, N = 10 hücre.",
        sinir: "Sınır şartları: sol uçta T_A = 100 °C, sağ uçta T_B = 200 °C (Dirichlet); sınır hücrelerinde yarım hücre (dx/2) kullan.",
        algo: "Algoritma ve kısıtlar: Gauss-Seidel iterasyonu, for ve while döngüleri, yakınsama toleransı 1e-6. Harici NuGet paketi ve LINQ kullanma.",
        cikti: "Çıktı biçimi: CultureInfo.InvariantCulture ile, konsolda hizalı tablo yazdır (x, T_FVM, T_analitik, hata).",
        dogr: "Doğrulama: Analitik çözümle karşılaştır, RMSE hesapla ve N = 20 ile test et.",
        sand: "Güvenlik: Yalnızca BilgisayarProgramlama sandbox klasörü içinde çalış; dosya silmeden önce onay iste."
      }
    },
    {
      id: "csv",
      name: "Deneysel CSV okuyucu + korelasyon (C#)",
      lang: /c#|c\s?sharp|csharp/,
      env: /\.net|dotnet|net\s?9|konsol|console|program\.cs|csproj/,
      phys: [
        /csv|virg[üu]l|noktal[ıi]\s*virg[üu]l|sat[ıi]r|s[üu]tun|ba[sş]l[ıi]k|deneysel\s*veri/,
        /korelasyon|pearson|regresyon|r\s*=|r²|r\^2/,
        /form[üu]l|denklem|ortalama|standart\s*sapma|kovaryans|toplam|σ|∑|sigma/
      ],
      physTip: "Veri modelini yaz: CSV sütunları, Pearson korelasyon katsayısı r ve formülü (ortalama, standart sapma, kovaryans).",
      bc: [
        /eksik\s*veri|bo[sş]\s*sat[ıi]r|hatal[ıi]\s*sat[ıi]r|\bnan\b|ge[çc]ersiz|bozuk/,
        /ba[sş]l[ıi]k\s*sat[ıi]r|ayra[çc]|noktal[ıi]\s*virg[üu]l|ilk\s*sat[ıi]r/,
        /dosya\s*bulunamad|try|catch|hata\s*y[öo]net|istisna|exception|dosya\s*yolu/
      ],
      bcTip: "Kenar durumları yaz: eksik/bozuk satırlar, başlık satırı ve ayraç, dosya bulunamadığında hata yönetimi.",
      examples: {
        weak: "Bir CSV dosyasını okuyan bir kod yaz, her şeyi yap, güzel olsun. Korelasyonu da bulsun.",
        mid: "Sen bir mühendislik asistanısın. C# .NET 9.0 ile deney.csv dosyasındaki sıcaklık ve gerilme sütunlarını oku, Pearson korelasyon katsayısını hesapla. Dosyada 50 satır, 3 sütun var. Sonucu konsola yazdır.",
        strong: "Sen, Makine Mühendisliği 2. sınıf öğrencilerine C# öğreten bir eğitmensin; hedef kitle programlamaya yeni başlayan öğrenciler.\n\n" +
          "Görev: C# .NET 9.0 konsol uygulaması yaz. Veri/deney.csv dosyasını oku (noktalı virgül ayraçlı, ilk satır başlık, 3 sütun: sıcaklık [°C], gerilme [MPa], uzama [%], yaklaşık 50 satır).\n" +
          "Model: Pearson korelasyon katsayısı r = kovaryans / (standart sapma_x · standart sapma_y); ortalama ve standart sapmayı formülle kendin hesapla.\n" +
          "Kenar durumlar: eksik veya hatalı satırları atla ve say; dosya bulunamazsa try-catch ile anlaşılır hata mesajı ver.\n" +
          "Kısıtlar: for ve while döngüleri kullan, if / else if / else yapılarını açık yaz; harici NuGet paketi ve LINQ kullanma.\n" +
          "Biçim: CultureInfo.InvariantCulture kullan, Console.OutputEncoding = UTF8 ayarla; her sütun çifti için r değerini konsolda hizalı tablo olarak yazdır.\n" +
          "Doğrulama: Elle hesaplanmış küçük bir örnek veriyle (5 satır) test et ve sonucu referans değerle karşılaştır.\n" +
          "Güvenlik: Yalnızca BilgisayarProgramlama sandbox klasörü içinde çalış, Veri/ altındaki dosyaların üzerine yazma, silme işlemi için onay iste."
      },
      tpl: {
        rol: "Rol ve hedef kitle: Sen, Makine Mühendisliği 2. sınıf öğrencilerine C# öğreten bir eğitmensin.",
        dil: "Dil ve teknoloji: C# .NET 9.0 konsol uygulaması olarak yaz.",
        fiz: "Veri modeli: Pearson korelasyon katsayısı r = kovaryans / (standart sapma_x · standart sapma_y); ortalama ve standart sapmayı formülle hesapla.",
        sayi: "Parametreler: Veri/deney.csv, 3 sütun (sıcaklık [°C], gerilme [MPa], uzama [%]), yaklaşık 50 satır.",
        sinir: "Kenar durumlar: eksik veya hatalı satırları atla ve say; ilk satır başlık, ayraç noktalı virgül; dosya yoksa try-catch ile hata mesajı ver.",
        algo: "Algoritma ve kısıtlar: for ve while döngüleri, açık if / else if / else yapıları; harici NuGet paketi ve LINQ kullanma.",
        cikti: "Çıktı biçimi: CultureInfo.InvariantCulture ile, r değerlerini konsolda hizalı tablo olarak yazdır.",
        dogr: "Doğrulama: 5 satırlık elle hesaplanmış örnek veriyle test et, referans değerle karşılaştır.",
        sand: "Güvenlik: Yalnızca BilgisayarProgramlama sandbox klasörü içinde çalış; Veri/ altındaki dosyaların üzerine yazma, silmeden önce onay iste."
      }
    },
    {
      id: "web",
      name: "Sıcaklık profili web grafiği (HTML/JS)",
      lang: /html|javascript|\bjs\b|canvas|svg/,
      env: /tek\s*dosya|taray[ıi]c[ıi]|chrome|edge|file:\/\/|offline|çevrimd[ıi][sş][ıi]|cdn|harici\s*k[üu]t[üu]phane|es6|es20/,
      phys: [
        /s[ıi]cakl[ıi]k|profil|t\(x\)|k[oö]nd[üu]ksiyon|[ıi]s[ıi]\s*ilet/,
        /grafik|chart|canvas|svg|çiz|plot/,
        /eksen|[öo]l[çc]ek|[ıi]zgara|legend|lejant|etiket|renk|tooltip|ba[sş]l[ıi]k|birim/
      ],
      physTip: "Ne çizileceğini yaz: sıcaklık profili T(x), grafik türü (canvas/SVG), eksenler, etiketler ve renkler.",
      bc: [
        /s[ıi]n[ıi]r|aral[ıi]k|\bmin\b|\bmax\b|eksen\s*aral/,
        /bo[sş]\s*veri|hata|ge[çc]ersiz|kontrol/,
        /x\s*=\s*0|x\s*=\s*l|u[çc]|ba[sş]lang[ıi][çc]|son\s*nokta/
      ],
      bcTip: "Sınırları yaz: x ekseni 0–L, T ekseni min–max aralığı, uç noktaların (x=0, x=L) gösterimi, boş/geçersiz veri kontrolü.",
      examples: {
        weak: "Sıcaklık için bir kod yaz, güzel olsun. Grafik çizsin.",
        mid: "Sen bir web geliştiricisisin. Tek dosyalık HTML ve JavaScript ile 0–0.5 m arasında sıcaklık profilini canvas üzerinde çiz. Sol uç 100 °C, sağ uç 200 °C, 11 nokta olsun. Eksenleri etiketle.",
        strong: "Sen, Makine Mühendisliği 2. sınıf öğrencilerine web ile veri görselleştirme gösteren bir eğitmensin; hedef kitle yeni başlayan öğrenciler.\n\n" +
          "Görev: Tek dosyalık HTML + JavaScript (ES6) ile sıcaklık profili T(x) grafiği çiz; Chrome/Edge'de dosyaya çift tıklayarak (file://) açılsın, CDN veya harici kütüphane olmasın.\n" +
          "Model: L = 0.5 m, T(0) = 100 °C, T(L) = 200 °C, 11 noktada doğrusal ve parabolik (q''' = 100000 W/m³, k = 50 W/(m·K)) profili karşılaştır.\n" +
          "Sınırlar: x ekseni 0–L, T ekseni min–max değerlerine göre otomatik aralık; uç noktalar (x = 0 ve x = L) işaretli; boş veya geçersiz veri için hata mesajı göster.\n" +
          "Kod: for döngüsüyle noktaları çiz, fonksiyonlara ayır, if / else ile veri kontrolü yap; fetch ve harici paket kullanma.\n" +
          "Biçim: Canvas üzerinde ızgara, eksen etiketleri (birimlerle), iki renkli çizgi ve lejant göster; sayıları 2 ondalık basamakla yazdır.\n" +
          "Doğrulama: Analitik formülle çizilen eğriyi karşılaştır, uç noktaları kontrol et ve maksimum hatayı sayfada yazdır.\n" +
          "Güvenlik: Yalnızca BilgisayarProgramlama sandbox klasörü içinde çalış, ağ erişimi kurma, dosya silmeden önce onay iste."
      },
      tpl: {
        rol: "Rol ve hedef kitle: Sen, Makine Mühendisliği 2. sınıf öğrencilerine web ile veri görselleştirme gösteren bir eğitmensin.",
        dil: "Dil ve teknoloji: Tek dosyalık HTML + JavaScript (ES6); tarayıcıda file:// ile açılsın, CDN kullanma.",
        fiz: "Çizilecek model: Sıcaklık profili T(x); canvas üzerinde grafik, eksen etiketleri (birimli), ızgara ve renkler.",
        sayi: "Parametreler: L = 0.5 m, T(0) = 100 °C, T(L) = 200 °C, 11 nokta, k = 50 W/(m·K), q''' = 100000 W/m³.",
        sinir: "Sınırlar: x ekseni 0–L, T ekseni min–max aralığı; uç noktalar (x = 0 ve x = L) işaretli; boş/geçersiz veri için hata mesajı.",
        algo: "Kod kısıtları: for döngüsü, fonksiyonlara ayrılmış yapı, if / else kontrolleri; fetch ve harici kütüphane kullanma.",
        cikti: "Çıktı biçimi: canvas üzerinde iki renkli çizgi, lejant ve sayılar 2 ondalık basamakla.",
        dogr: "Doğrulama: Analitik eğriyle karşılaştır, uç noktaları kontrol et, maksimum hatayı sayfada göster.",
        sand: "Güvenlik: Yalnızca BilgisayarProgramlama sandbox klasörü içinde çalış, ağ erişimi kurma, dosya silmeden önce onay iste."
      }
    }
  ];

  /* ------------------------------------------------------------------ */
  /* Puanlama                                                            */
  /* ------------------------------------------------------------------ */
  var VAGUE = /bir\s+kod\s+yaz|g[üu]zel\s+olsun|her\s*[sş]eyi\s+yap|herşeyi\s+yap|iyi\s+olsun|kolay\s+olsun|en\s+iyi\s+[sş]ekilde/g;

  function norm(text) {
    return String(text || "").toLocaleLowerCase("tr-TR");
  }

  function countMatches(tests, t) {
    var n = 0;
    for (var i = 0; i < tests.length; i++) {
      if (tests[i].test(t)) {
        n++;
      }
    }
    return n;
  }

  // Her ölçüt: id, ad, ağırlık, tip ve bir fonksiyon (0..1 oran döndürür)
  function buildCriteria(task) {
    return [
      {
        id: "rol", name: "Rol / hedef kitle", weight: 8,
        tip: "Modele bir rol ve hedef kitle ver: \"Sen bir ... eğitmenisin; hedef kitle Makine Müh. 2. sınıf öğrencileri.\"",
        ratio: function (t) {
          var tests = [
            /(^|\s)sen(\s|,|$)|m[üu]hendis|uzman|asistan|e[ğg]itmen|rol[üu]nde|gibi\s+davran|deneyimli/,
            /[öo][ğg]renci|hedef\s*kitle|2\.\s*s[ıi]n[ıi]f|ba[sş]lang[ıi][çc]|ders/
          ];
          return countMatches(tests, t) / 2;
        }
      },
      {
        id: "dil", name: "Dil ve teknoloji", weight: 10,
        tip: "Dili ve ortamı belirt: örn. \"C# .NET 9.0 konsol uygulaması\" (veya \"tek dosyalık HTML + JS\").",
        ratio: function (t) {
          return countMatches([task.lang, task.env], t) / 2;
        }
      },
      {
        id: "fiz", name: "Fiziksel model / denklem", weight: 14,
        tip: task.physTip,
        ratio: function (t) {
          return Math.min(1, countMatches(task.phys, t) / 2);
        }
      },
      {
        id: "sayi", name: "Sayısal parametreler ve birimler", weight: 14,
        tip: "Somut sayılar ve birimler ver: L = 0.5 m, k = 50 W/(m·K), T = 100 °C, N = 10 (en az 4 değer).",
        ratio: function (t) {
          var found = t.match(/\d+(?:[.,]\d+)?(?:e[-+]?\d+)?/g);
          var count = found ? found.length : 0;
          var unitRe = /°c|\bw\/|w\/\(|\bmm\b|\bcm\b|\bkw\b|\bpa\b|\bmpa\b|\bkg\b|\bkelvin\b|\bwatt\b|\bmetre\b|\bsaniye\b|\bm\b|\bk\b|\bhz\b|\bsn\b|derece|%/;
          var unitPart = unitRe.test(t) ? 1 : 0;
          return 0.7 * Math.min(1, count / 4) + 0.3 * unitPart;
        }
      },
      {
        id: "sinir", name: "Sınır şartları / kenar durumlar", weight: 12,
        tip: task.bcTip,
        ratio: function (t) {
          return Math.min(1, countMatches(task.bc, t) / 2);
        }
      },
      {
        id: "algo", name: "Algoritma ve kod kısıtları", weight: 16,
        tip: "Algoritmayı ve kısıtları yaz: for/while döngüsü, Gauss-Seidel, tolerans (1e-6), \"NuGet ve LINQ kullanma\".",
        ratio: function (t) {
          var tests = [
            /\bfor\b|\bwhile\b|d[öo]ng[üu]|if\s*\/\s*else|else\s*if/,
            /gauss|seidel|jacobi|tdma|thomas|iterasyon|iteratif|algoritma|fonksiyon|metot|method/,
            /tolerans|yak[ıi]nsama|epsilon|1e-\d|10\^-|max\.?\s*iter|maksimum\s*iterasyon|kriter/,
            /nuget|linq|harici\s*(paket|k[üu]t[üu]phane)|standart\s*k[üu]t[üu]phane|k[üu]t[üu]phane\s*kullanma|paket\s*(ekleme|kullanma)|ba[ğg][ıi]ml[ıi]l[ıi]k|cdn|fetch/
          ];
          return Math.min(1, countMatches(tests, t) / 3);
        }
      },
      {
        id: "cikti", name: "Çıktı biçimi", weight: 8,
        tip: "Çıktıyı tarif et: \"konsolda hizalı tablo (x, T_FVM, T_analitik, hata), InvariantCulture\".",
        ratio: function (t) {
          var tests = [
            /[cç][ıi]kt[ıi]|yazd[ıi]r|print|g[öo]ster|rapor/,
            /tablo|s[üu]tun|kolon|hizal|csv|json|format|bi[çc]im|ondal[ıi]k|basamak|invariantculture|ba[sş]l[ıi]k/,
            /konsol|console|ekran|dosya|html|canvas|taray[ıi]c[ıi]/
          ];
          return Math.min(1, countMatches(tests, t) / 2);
        }
      },
      {
        id: "dogr", name: "Doğrulama / test", weight: 10,
        tip: "Doğrulama iste: analitik çözümle karşılaştır, RMSE hesapla, küçük bir test senaryosu çalıştır.",
        ratio: function (t) {
          var tests = [
            /analitik|kar[sş][ıi]la[sş]t[ıi]r|do[ğg]rula|referans|beklenen|exact|ger[çc]ek\s*[çc][öo]z[üu]m/,
            /rmse|\bmae\b|ortalama\s*kare|maks\w*\s*(fark|hata)|sapma|hata\s*oran|\br²|r\^2|hata\s*hesap|hatay[ıi]/,
            /test|birim\s*test|[öo]rnek\s*(veri|girdi)|senaryo|enerji\s*dengesi|korunum|assert|kontrol\s*et/
          ];
          return Math.min(1, countMatches(tests, t) / 2);
        }
      },
      {
        id: "sand", name: "Sandbox ve güvenlik", weight: 8,
        tip: "Güvenlik sınırı ekle: \"Yalnızca BilgisayarProgramlama sandbox klasörü içinde çalış; silme işlemleri için onay iste.\"",
        ratio: function (t) {
          var tests = [
            /sandbox|bilgisayarprogramlama|proje\s*klas[öo]r|klas[öo]r[üu]?n?\s*(i[çc]inde|d[ıi][sş][ıi]na)/,
            /silme|silmeden|onay|sormadan|izin|geri\s*al[ıi]n|g[üu]venli|yedek/,
            /proje\s*d[ıi][sş][ıi]|[üu]zerine\s*yaz|a[ğg]\s*eri[sş]im|internet|sistem\s*(klas[öo]r|dosya)/
          ];
          return Math.min(1, countMatches(tests, t) / 2);
        }
      }
    ];
  }

  function gradeFor(score) {
    if (score < 40) { return { label: "Belirsiz Prompt", level: "bad" }; }
    if (score < 70) { return { label: "Gelişmekte", level: "warn" }; }
    if (score < 85) { return { label: "İyi Prompt", level: "good" }; }
    return { label: "Mühendislik Promptu", level: "good" };
  }

  function findTask(id) {
    for (var i = 0; i < TASKS.length; i++) {
      if (TASKS[i].id === id) { return TASKS[i]; }
    }
    return TASKS[0];
  }

  function analyzeFor(text, task) {
    var raw = String(text || "");
    var t = norm(raw);
    var defs = buildCriteria(task);
    var criteria = [];
    var sum = 0;
    for (var i = 0; i < defs.length; i++) {
      var r = defs[i].ratio(t);
      if (r < 0) { r = 0; }
      if (r > 1) { r = 1; }
      var earned = Math.round(defs[i].weight * r * 10) / 10;
      sum += earned;
      criteria.push({
        id: defs[i].id, name: defs[i].name, weight: defs[i].weight,
        earned: earned, ratio: r, ok: r >= 0.8, tip: defs[i].tip
      });
    }

    var warnings = [];
    var penalty = 0;
    var words = raw.trim() === "" ? 0 : raw.trim().split(/\s+/).length;
    if (words > 0 && words < 15) {
      penalty += 4;
      warnings.push("Prompt çok kısa (" + words + " kelime): −4 puan. Bağlamı ve ayrıntıları ekle.");
    }
    var vagueFound = t.match(VAGUE);
    if (vagueFound) {
      var vp = Math.min(4, 2 * vagueFound.length);
      penalty += vp;
      warnings.push("Belirsiz ifade bulundu (\"" + vagueFound[0] + "\"): −" + vp + " puan. \"Güzel olsun\" yerine ölçülebilir istek yaz.");
    }

    var score = Math.round(sum - penalty);
    if (score < 0) { score = 0; }
    if (score > 100) { score = 100; }
    if (words === 0) { score = 0; }

    var missing = [];
    for (var j = 0; j < criteria.length; j++) {
      if (!criteria[j].ok) { missing.push(criteria[j]); }
    }
    missing.sort(function (a, b) {
      return (b.weight - b.earned) - (a.weight - a.earned);
    });
    var suggestions = [];
    for (var k = 0; k < missing.length && k < 3; k++) {
      suggestions.push({ name: missing[k].name, tip: missing[k].tip, gain: Math.round((missing[k].weight - missing[k].earned) * 10) / 10 });
    }

    return {
      score: score, criteria: criteria, warnings: warnings, suggestions: suggestions,
      words: words, chars: raw.length, penalty: penalty, grade: gradeFor(score)
    };
  }

  /* ------------------------------------------------------------------ */
  /* Maliyet tahmini                                                     */
  /* ------------------------------------------------------------------ */
  var PROFILES = [
    { id: "fast", name: "Hızlı / Küçük model", price: 0.035, thinking: 1 },
    { id: "balanced", name: "Dengeli model", price: 0.15, thinking: 1 },
    { id: "heavy", name: "Ağır akıl yürütme modeli", price: 0.65, thinking: 2.5 }
  ];
  var OUTPUT_TOKENS = 2500;

  function attemptsFor(score) {
    if (score >= 80) { return 1; }
    if (score >= 60) { return 2; }
    if (score >= 40) { return 3; }
    return 4;
  }

  function findProfile(id) {
    for (var i = 0; i < PROFILES.length; i++) {
      if (PROFILES[i].id === id) { return PROFILES[i]; }
    }
    return PROFILES[1];
  }

  function estimateCost(text, score, profile) {
    var promptTokens = Math.ceil(String(text || "").length / 3.2);
    var out = Math.round(OUTPUT_TOKENS * profile.thinking);
    var attempts = attemptsFor(score);
    var total = attempts * (promptTokens + out);
    var cost = total / 100000 * profile.price;
    return { promptTokens: promptTokens, outputTokens: out, attempts: attempts, total: total, cost: cost };
  }

  function fmtUsd(v) {
    if (v >= 0.1) { return "$" + v.toFixed(3); }
    return "$" + v.toFixed(4);
  }

  function fmtInt(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  /* ------------------------------------------------------------------ */
  /* DOM yardımcıları (kullanıcı metni asla innerHTML ile eklenmez)      */
  /* ------------------------------------------------------------------ */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text !== undefined && text !== null) { e.textContent = text; }
    return e;
  }

  function clear(node) {
    while (node.firstChild) { node.removeChild(node.firstChild); }
  }

  var SVGNS = "http://www.w3.org/2000/svg";
  var RING_R = 52;
  var RING_C = 2 * Math.PI * RING_R;

  function buildGauge() {
    var wrap = el("div", "pl-gauge");
    var svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("viewBox", "0 0 120 120");
    svg.setAttribute("class", "pl-gauge-svg");
    var track = document.createElementNS(SVGNS, "circle");
    track.setAttribute("cx", "60"); track.setAttribute("cy", "60"); track.setAttribute("r", String(RING_R));
    track.setAttribute("class", "pl-ring-track");
    var prog = document.createElementNS(SVGNS, "circle");
    prog.setAttribute("cx", "60"); prog.setAttribute("cy", "60"); prog.setAttribute("r", String(RING_R));
    prog.setAttribute("transform", "rotate(-90 60 60)");
    prog.setAttribute("class", "pl-ring-prog pl-lv-none");
    prog.setAttribute("stroke-dasharray", "0 " + RING_C.toFixed(2));
    svg.appendChild(track);
    svg.appendChild(prog);
    var center = el("div", "pl-gauge-center");
    var num = el("div", "pl-gauge-num", "–");
    var of = el("div", "pl-gauge-of", "/ 100");
    center.appendChild(num);
    center.appendChild(of);
    wrap.appendChild(svg);
    wrap.appendChild(center);
    return { root: wrap, prog: prog, num: num };
  }

  /* ------------------------------------------------------------------ */
  /* Durum                                                               */
  /* ------------------------------------------------------------------ */
  var best = 0;
  try {
    var saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved !== null && !isNaN(parseInt(saved, 10))) {
      best = Math.max(0, Math.min(100, parseInt(saved, 10)));
    }
  } catch (e0) { /* localStorage kullanılamıyor: bellekte devam */ }

  function registerScore(score) {
    if (score > best) {
      best = score;
      try { window.localStorage.setItem(STORAGE_KEY, String(best)); } catch (e1) { /* yoksay */ }
      try {
        document.dispatchEvent(new CustomEvent("promptlab:score", { detail: { score: score, best: best } }));
      } catch (e2) { /* yoksay */ }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Arayüz                                                              */
  /* ------------------------------------------------------------------ */
  function mount(root) {
    var task = TASKS[0];
    var timer = null;

    clear(root);
    var wrap = el("div", "pl-wrap");

    // Başlık
    var head = el("div", "pl-head");
    var h = el("h2", "pl-title", "Prompt Atölyesi");
    var badge = el("span", "pl-badge", "Kural tabanlı puanlayıcı • yapay zekâ değildir");
    var intro = el("p", "pl-intro",
      "Kendi prompt'unu yaz; puanlayıcı iyi bir mühendislik prompt'unun bileşenlerini (rol, dil, fiziksel model, sayısal değerler, sınır şartları, algoritma kısıtları, çıktı biçimi, doğrulama, güvenlik) kontrol eder. " +
      "Bu araç gerçek bir yapay zekâ değil, eğitsel amaçlı bir sezgisel (kural tabanlı) puanlayıcıdır: anahtar kelimelere bakar, anlamı anlamaz. Amaç, iyi prompt alışkanlığı kazanmaktır.");
    var htop = el("div", "pl-head-top");
    htop.appendChild(h);
    htop.appendChild(badge);
    head.appendChild(htop);
    head.appendChild(intro);
    wrap.appendChild(head);

    var grid = el("div", "pl-grid");
    var left = el("div", "pl-col pl-card");
    var right = el("div", "pl-col");

    // Sol: görev + editör
    var taskLabel = el("label", "pl-label", "Görev seç");
    taskLabel.setAttribute("for", "plTaskSelect");
    var taskSel = el("select", "pl-select");
    taskSel.id = "plTaskSelect";
    for (var i = 0; i < TASKS.length; i++) {
      var opt = el("option", "", TASKS[i].name);
      opt.value = TASKS[i].id;
      taskSel.appendChild(opt);
    }
    var taLabel = el("label", "pl-label", "Prompt'unu yaz");
    taLabel.setAttribute("for", "plPromptText");
    var ta = el("textarea", "pl-textarea");
    ta.id = "plPromptText";
    ta.rows = 14;
    ta.setAttribute("spellcheck", "false");
    ta.placeholder = "Buraya yapay zekâ kodlama asistanına vereceğin prompt'u yaz...";
    var counter = el("div", "pl-counter", "0 kelime • 0 karakter");

    var row1 = el("div", "pl-btn-row");
    var bAnalyze = el("button", "btn btn-primary", "Analiz Et");
    var bWeak = el("button", "btn btn-sm", "Örnek: Zayıf");
    var bMid = el("button", "btn btn-sm", "Örnek: Orta");
    var bStrong = el("button", "btn btn-sm", "Örnek: Güçlü");
    var row2 = el("div", "pl-btn-row");
    var bFill = el("button", "btn btn-accent", "Eksikleri Tamamla");
    var bClear = el("button", "btn btn-ghost", "Temizle");
    var buttons = [bAnalyze, bWeak, bMid, bStrong, bFill, bClear];
    for (var b = 0; b < buttons.length; b++) { buttons[b].type = "button"; }
    row1.appendChild(bAnalyze);
    row1.appendChild(bWeak);
    row1.appendChild(bMid);
    row1.appendChild(bStrong);
    row2.appendChild(bFill);
    row2.appendChild(bClear);

    left.appendChild(taskLabel);
    left.appendChild(taskSel);
    left.appendChild(taLabel);
    left.appendChild(ta);
    left.appendChild(counter);
    left.appendChild(row1);
    left.appendChild(row2);

    // Sağ: sonuçlar
    var resCard = el("div", "pl-card pl-results");
    var costCard = el("div", "pl-card pl-cost");
    right.appendChild(resCard);
    right.appendChild(costCard);

    grid.appendChild(left);
    grid.appendChild(right);
    wrap.appendChild(grid);
    root.appendChild(wrap);

    // Sonuç iskeleti
    var top = el("div", "pl-res-top");
    var gauge = buildGauge();
    var topInfo = el("div", "pl-res-info");
    var gradeEl = el("div", "pl-grade", "Henüz analiz yok");
    var bestEl = el("div", "pl-best");
    var noteEl = el("div", "pl-note", "Prompt yazınca puan otomatik güncellenir.");
    topInfo.appendChild(gradeEl);
    topInfo.appendChild(bestEl);
    topInfo.appendChild(noteEl);
    top.appendChild(gauge.root);
    top.appendChild(topInfo);
    var warnBox = el("div", "pl-warn-box");
    var critBox = el("div", "pl-crit-list");
    var sugTitle = el("h3", "pl-sub", "En önemli 3 iyileştirme önerisi");
    var sugBox = el("ol", "pl-sug-list");
    resCard.appendChild(top);
    resCard.appendChild(warnBox);
    resCard.appendChild(critBox);
    resCard.appendChild(sugTitle);
    resCard.appendChild(sugBox);

    // Maliyet iskeleti
    var costTitle = el("h3", "pl-sub", "Maliyet tahmini");
    var costNote = el("div", "pl-note", "Yaklaşık / eğitsel değerler (100 bin token başına): Hızlı $0,035 • Dengeli $0,15 • Ağır $0,65. Tur 3 tablosuyla uyumludur; gerçek fiyatlar değişir.");
    var profLabel = el("label", "pl-label", "Model profili");
    profLabel.setAttribute("for", "plProfileSelect");
    var profSel = el("select", "pl-select");
    profSel.id = "plProfileSelect";
    for (var p = 0; p < PROFILES.length; p++) {
      var po = el("option", "", PROFILES[p].name + " (≈ $" + String(PROFILES[p].price).replace(".", ",") + " / 100k token)");
      po.value = PROFILES[p].id;
      if (PROFILES[p].id === "balanced") { po.selected = true; }
      profSel.appendChild(po);
    }
    var costGrid = el("div", "pl-cost-grid");
    var costLesson = el("div", "pl-lesson");
    var cmpBox = el("div", "pl-cmp");
    costCard.appendChild(costTitle);
    costCard.appendChild(costNote);
    costCard.appendChild(profLabel);
    costCard.appendChild(profSel);
    costCard.appendChild(costGrid);
    costCard.appendChild(cmpBox);
    costCard.appendChild(costLesson);

    function metric(label, value) {
      var box = el("div", "metric-box pl-metric");
      box.appendChild(el("span", "", label));
      box.appendChild(el("strong", "", value));
      return box;
    }

    function levelClass(level) { return "pl-lv-" + level; }

    function renderCost(text, res) {
      clear(costGrid);
      clear(cmpBox);
      if (res.words === 0) {
        costGrid.appendChild(metric("Prompt token", "–"));
        costGrid.appendChild(metric("Beklenen deneme", "–"));
        costGrid.appendChild(metric("Toplam token", "–"));
        costGrid.appendChild(metric("Tahmini maliyet", "–"));
        costLesson.textContent = "Prompt yazdığında tahmini maliyet burada görünür.";
        return;
      }
      var prof = findProfile(profSel.value);
      var est = estimateCost(text, res.score, prof);
      costGrid.appendChild(metric("Prompt token (≈ karakter / 3,2)", "≈ " + fmtInt(est.promptTokens)));
      costGrid.appendChild(metric("Beklenen deneme", est.attempts + " kez"));
      var tokLabel = "Toplam token (çıktı " + fmtInt(est.outputTokens) + (prof.thinking > 1 ? ", düşünme ×2,5" : "") + ")";
      costGrid.appendChild(metric(tokLabel, "≈ " + fmtInt(est.total)));
      costGrid.appendChild(metric("Tahmini maliyet", fmtUsd(est.cost)));

      var weakText = task.examples.weak;
      var weakRes = analyzeFor(weakText, task);
      var weakEst = estimateCost(weakText, weakRes.score, prof);
      var tbl = el("table", "helper-table pl-cmp-table");
      var thead = el("tr");
      var heads = ["", "Puan", "Deneme", "Toplam token", "Maliyet"];
      for (var hh = 0; hh < heads.length; hh++) { thead.appendChild(el("th", "", heads[hh])); }
      tbl.appendChild(thead);
      var rows = [
        ["Bu prompt", String(res.score), String(est.attempts), "≈ " + fmtInt(est.total), fmtUsd(est.cost)],
        ["Zayıf örnek", String(weakRes.score), String(weakEst.attempts), "≈ " + fmtInt(weakEst.total), fmtUsd(weakEst.cost)]
      ];
      for (var r = 0; r < rows.length; r++) {
        var tr = el("tr");
        for (var c = 0; c < rows[r].length; c++) {
          tr.appendChild(el(c === 0 ? "th" : "td", "", rows[r][c]));
        }
        tbl.appendChild(tr);
      }
      cmpBox.appendChild(el("div", "pl-cmp-title", "Mini karşılaştırma (aynı model profili)"));
      cmpBox.appendChild(tbl);

      var lesson;
      if (est.attempts < weakEst.attempts && est.cost < weakEst.cost) {
        var ratio = weakEst.cost / est.cost;
        lesson = "Ders: Bu prompt zayıf örnekten " + (est.promptTokens / Math.max(1, weakEst.promptTokens)).toFixed(0) +
          " kat daha uzun ama toplamda yaklaşık " + ratio.toFixed(1).replace(".", ",") +
          " kat daha ucuz; çünkü yeniden deneme (retry) sayısını azaltıyor. İyi prompt = daha az tekrar = daha düşük toplam maliyet.";
      } else if (est.attempts >= 3) {
        lesson = "Ders: Eksik prompt, modelin tahmin yürütmesine ve defalarca denemene yol açar; her deneme çıktı tokenı demektir. Eksikleri tamamlayıp maliyeti düşür.";
      } else {
        lesson = "Ders: Prompt'a harcanan birkaç yüz token, çıktıdaki binlerce tokenı ve tekrar denemeleri önler. Uzun ama net prompt çoğu zaman daha ucuzdur.";
      }
      costLesson.textContent = lesson;
    }

    function renderResults(text, res) {
      var level = res.words === 0 ? "none" : res.grade.level;
      var len = RING_C * res.score / 100;
      gauge.prog.setAttribute("stroke-dasharray", len.toFixed(2) + " " + RING_C.toFixed(2));
      gauge.prog.setAttribute("class", "pl-ring-prog " + levelClass(level));
      gauge.num.textContent = res.words === 0 ? "–" : String(res.score);
      gauge.num.className = "pl-gauge-num " + levelClass(level);
      gradeEl.textContent = res.words === 0 ? "Henüz analiz yok" : res.grade.label;
      gradeEl.className = "pl-grade " + levelClass(level);
      bestEl.textContent = "En iyi puanın: " + best + " / 100";
      noteEl.textContent = res.words === 0
        ? "Prompt yazınca puan otomatik güncellenir."
        : "Yeşil ≥ 70, sarı 40–69, kırmızı < 40. Puan, ölçüt ağırlıklarının toplamından cezalar düşülerek bulunur.";

      clear(warnBox);
      for (var w = 0; w < res.warnings.length; w++) {
        warnBox.appendChild(el("div", "pl-warning", "⚠ " + res.warnings[w]));
      }

      clear(critBox);
      for (var i = 0; i < res.criteria.length; i++) {
        var c = res.criteria[i];
        var item = el("div", "pl-crit " + (c.ok ? "pl-ok" : "pl-miss"));
        var line = el("div", "pl-crit-line");
        line.appendChild(el("span", "pl-mark", c.ok ? "✓" : "✗"));
        line.appendChild(el("span", "pl-crit-name", c.name));
        line.appendChild(el("span", "pl-crit-pts", c.earned.toFixed(c.earned % 1 === 0 ? 0 : 1) + " / " + c.weight));
        var bar = el("div", "pl-bar");
        var fill = el("div", "pl-bar-fill " + (c.ratio >= 0.8 ? "pl-lv-good" : (c.ratio >= 0.4 ? "pl-lv-warn" : "pl-lv-bad")));
        fill.style.width = Math.round(c.ratio * 100) + "%";
        bar.appendChild(fill);
        item.appendChild(line);
        item.appendChild(bar);
        if (!c.ok) {
          item.appendChild(el("div", "pl-tip", "İpucu: " + c.tip));
        }
        critBox.appendChild(item);
      }

      clear(sugBox);
      if (res.words === 0) {
        sugBox.appendChild(el("li", "", "Önce bir örnek yükle veya kendi prompt'unu yaz."));
      } else if (res.suggestions.length === 0) {
        sugBox.appendChild(el("li", "", "Harika! Tüm ölçütler karşılandı. Şimdi bu prompt'u gerçek bir asistanda dene."));
      } else {
        for (var s = 0; s < res.suggestions.length; s++) {
          var li = el("li", "");
          li.appendChild(el("strong", "", res.suggestions[s].name + " (+" + res.suggestions[s].gain + " puan): "));
          li.appendChild(document.createTextNode(res.suggestions[s].tip));
          sugBox.appendChild(li);
        }
      }
      renderCost(text, res);
    }

    function run() {
      var text = ta.value;
      var res = analyzeFor(text, task);
      counter.textContent = res.words + " kelime • " + res.chars + " karakter";
      if (res.words > 0) { registerScore(res.score); }
      renderResults(text, res);
      return res;
    }

    function setText(v) {
      ta.value = v;
      run();
    }

    ta.addEventListener("input", function () {
      if (timer) { window.clearTimeout(timer); }
      var words = ta.value.trim() === "" ? 0 : ta.value.trim().split(/\s+/).length;
      counter.textContent = words + " kelime • " + ta.value.length + " karakter";
      timer = window.setTimeout(run, 300);
    });
    taskSel.addEventListener("change", function () {
      task = findTask(taskSel.value);
      run();
    });
    profSel.addEventListener("change", run);
    bAnalyze.addEventListener("click", run);
    bWeak.addEventListener("click", function () { setText(task.examples.weak); });
    bMid.addEventListener("click", function () { setText(task.examples.mid); });
    bStrong.addEventListener("click", function () { setText(task.examples.strong); });
    bClear.addEventListener("click", function () { setText(""); ta.focus(); });
    bFill.addEventListener("click", function () {
      var res = analyzeFor(ta.value, task);
      var add = [];
      for (var i = 0; i < res.criteria.length; i++) {
        if (!res.criteria[i].ok) {
          add.push(task.tpl[res.criteria[i].id]);
        }
      }
      if (add.length === 0) {
        noteEl.textContent = "Eksik ölçüt yok; eklenecek bir şey bulunamadı.";
        return;
      }
      var cur = ta.value.replace(/\s+$/, "");
      ta.value = (cur === "" ? "" : cur + "\n\n") + add.join("\n");
      run();
    });

    run();
  }

  /* ------------------------------------------------------------------ */
  /* Genel API                                                           */
  /* ------------------------------------------------------------------ */
  window.PromptLab = {
    getBestScore: function () { return best; },
    analyze: function (text, taskId) {
      var res = analyzeFor(text, findTask(taskId || "fvm"));
      return { score: res.score, criteria: res.criteria, warnings: res.warnings, suggestions: res.suggestions };
    }
  };

  function init() {
    var root = document.getElementById("promptLabRoot");
    if (root) { mount(root); }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
