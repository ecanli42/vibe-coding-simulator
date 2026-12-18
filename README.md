# Vibe Coding Simülatörü · V5

Selçuk Üniversitesi Teknoloji Fakültesi Makine Mühendisliği Bölümü, ikinci sınıf Bilgisayar Programlama dersi için etkileşimli 13. hafta uygulaması.

## Kullanım

`docs/index.html` dosyasını tarayıcıda açın. Başlat düğmesinden sonra 10 saniyelik rehber görünür. Hemen başla ile atlayabilir veya okumak için duraklatabilirsiniz. Terminal Ajanı ve sunum görünümü ilk turda açıktır. Tarayıcıyı tam ekran yapmak için Tam ekran düğmesini kullanın.

Dokuz turda proje sınırı, istem, model, izin, alt ajan, devir, Git, fiziksel doğrulama ve güvenlik kararları verilir. Yeni Oyun düğmesi takım ve bütçe ayarlarını açar. Finalde PNG kartı indirilebilir. Ajan planlayıcı ve Hata avı bağımsız etkinliklerdir.

EN opens an English edition with the same nine core decisions, score card, agent planner and bug hunt. The full IDE tools, team options, events and extended reports are available in the Turkish edition.

## GitHub Pages yayını

1. GitHub üzerinde ana dalı `main` olan yeni bir depo oluşturun. Örneğin `vibe-coding-simulatoru`. Ücretsiz GitHub hesabında herkese açık depo kullanabilirsiniz.
2. Yayın ZIP’ini bilgisayarınızda boş bir dizine açın. Depo kökünde `.github/workflows/pages.yml`, `docs`, `src` ve `check.cjs` görünmelidir. Tüm BilgisayarProgramlama dizinini veya ZIP dosyasının kendisini göndermeyin. GitHub Desktop ile bu dosyaları yeni deponun içine alıp commit ve push yapabilirsiniz.
3. Depoda **Settings → Pages → Build and deployment → Source → GitHub Actions** seçin. İlk gönderim bu seçimden önce olduysa **Actions → Publish Vibe Coding → Run workflow** ile yeniden başlatın.
4. Başarılı çalışmanın **deploy** adımında görünen adresi açın. Yalnızca `docs` siteye dönüşür. İş akışı kaynak paketini oluşturur ve paylaşım görseline tam yayın adresini ekler. Yeni main gönderimleri yayını yeniler.
5. Adresi oturum açmadan kontrol edin. QR kodunu telefonla okutun ve bağlantıyı sosyal medya gönderisinin taslağına yapıştırarak önizlemeyi kontrol edin. Sosyal ağlar görseli önbelleğe alabilir.

[GitHub Pages yayın kaynağı](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [İş akışları](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Veri ve kapsam

Senaryolar hazırdır. Model yanıtları ve fiyatlar eğitim amaçlıdır. API anahtarı veya giriş gerekmez. Oyun tarayıcıda çalışır. Türkçe sürümde kaydedilen puanlar ve atölye rekoru tarayıcıda tutulur. Ortak bilgisayarda takma ad kullanın. Sonuç görseline oyuncu adı eklenmez. QR kodu çevrimiçi adres için tarayıcıda üretilir. Yerel dosya yolu QR koduna dönüştürülmez.

## Teknik doğrulama

- Node.js 22 veya üzeri ile `node check.cjs` çalıştırın.
- .NET 9 SDK ile `dotnet run --project src/csharp-fvm-uygulamasi -- --test` çalıştırın. Deney verisini koruyun.
- İsteğe bağlı Edge ve Playwright kurulu geliştirme ortamında `node browser-test.cjs` çalıştırın. `--preview` seçeneği 1200 × 630 sosyal medya görselini yeniden üretir.
- QR kitaplığı Kazuhiko Arase tarafından geliştirilen qrcode-generator 1.4.4 sürümüdür. Lisans metni `docs/qr-license.txt` içindedir.

Geliştirme sırası Antigravity, Claude Code, ChatGPT ve Codex.
