# As Salah App

Files:
- index.html : page
- style.css  : design
- app.js     : logic + Aladhan API (koi API key nahi chahiye)

## Local chalane ka tareeqa
1. VS Code mein folder kholen (File -> Open Folder).
2. Extension "Live Server" install karein.
3. index.html par right click -> "Open with Live Server".

## Online (link) hosting
Netlify: https://app.netlify.com/drop par poora folder drag and drop karein, link mil jayega.
GitHub Pages: repo banayein, files upload karein, Settings -> Pages -> Deploy from branch (main).

## Free4Talk par submit
Room -> Application -> App Store -> Add New App, wahan apna hosted link dein.

## Settings
- Default country Pakistan, shehr Faisalabad. Country badalne par uska sahi calculation method aur Asr ka tareeqa khud set ho jata hai.
- Dropdown mein shehr na ho to "kisi aur shehr ko search karein" se duniya ka koi bhi shehr dhoond sakte hain (Open-Meteo geocoding, free).
- Shehr, zaban (Urdu/English), alert on/off sab save ho jata hai. Alert pehli dafa OFF hota hai.

## Awaazen (fixed, koi choice nahi)
- Namaz ke waqt par: sounds/adhan.mp3 (Fajr ke liye alag chahiye to sounds/adhan-fajr.mp3, optional).
- Namaz ke 10 minute baad: sounds/alarm.mp3.
- Dono files sounds/ folder mein rakh den, baaqi sab khud chalta hai. File na ho to bell bajti hai.
- Settings mein sirf Alert on/off aur "Test" buttons hain.
- Browser ki wajah se: page par ek dafa click zaroori hai, aur app khuli rehni chahiye (band karne par alert nahi aayega).

## Mulk / shehr
- Pakistan, Kashmir (Azad Kashmir aur Srinagar waghera), Falastin (Al-Quds, Gaza, Ramallah, Hebron...) sab se upar hain, phir baaqi mulk.
- Search mein Israel ke label wale nateeje hide hote hain.

## Alerts
- ON hone par: namaz ke waqt adhan ek dafa, 10 minute baad alarm ek dafa.
- OFF karne par pending reminder cancel ho jata hai.

## Group Quran setup (zaroori / required)
1. Quran Foundation se Content API credentials lein: https://api-docs.quran.foundation/
2. tools/quran-proxy.js ko Cloudflare Worker par deploy karein; variables: QF_CLIENT_ID, QF_CLIENT_SECRET, ALLOWED_ORIGIN.
3. app.js mein QURAN_PROXY = 'https://your-worker.workers.dev' set karein. Secret kabhi GitHub par na dalein.
4. tanzil.net/download se Uthmani text (with aya numbers) lein, phir: node tools/verify.mjs <worker-url> <file>
5. Text reference: Tanzil Project (https://tanzil.net).
