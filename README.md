# Chart Technical

نسخه مستقل وب برای توسعه بخش «نمودار بازار» برگرفته از قابلیت چندمنبعی پروژه Portfo_jadid.

## اجرای محلی
فایل‌ها را با یک static server اجرا کنید؛ برای نمونه:
`python -m http.server 8080`
سپس `http://localhost:8080` را باز کنید.

## منابع بازار
- Binance، Bybit، OKX، Bitget، KuCoin، Kraken و Coinbase: دریافت کندل از API عمومی مرورگر، با توجه به CORS و محدودیت‌های منطقه‌ای هر سرویس.
- LBank: در نسخه فعلی مسیر Futures به پراکسی امن سمت سرور نیاز دارد؛ نباید کلید خصوصی یا اطلاعات حساس در مرورگر قرار گیرد.

## معماری
- `index.html`: صفحه ورودی و محیط نمودار اصلی
- `styles.css`: رابط واکنش‌گرا و تم تیره
- `app.js`: وضعیت رابط، نمودار و ابزارهای تعاملی
- `adapters.js`: آداپتر مستقل دریافت کندل هر صرافی

موتور نمودار: Lightweight Charts 4.2.3.

## ابزارهای تحلیل نمودار
منوی یکپارچه ابزارها در نوار تایم‌فریم قرار دارد و شامل این گروه‌هاست:
- خطوط: Trend Line، Horizontal Line، Cross Line و Parallel Channel
- اندازه‌گیری: Measure و Date and Price Range
- مدیریت ترسیم‌ها: Hide Drawing، Lock All Drawings و Remove All Objects
- فیبوناچی: Fib Retracement، Trend-Based Fib Extension و Fib Channel
- معاملاتی: Long Position و Short Position با نمایش Entry، Stop، Target و نسبت ریسک به بازده
- اشکال و یادداشت: Rectangle، Polyline، Triangle و Text

منطق ابزارها در فایل مستقل `drawing-tools.js` نگهداری می‌شود تا توسعه ابزارهای نمودار از منطق دریافت داده صرافی‌ها جدا بماند. پیاده‌سازی از رفتارهای رایج ابزارهای نموداری الهام گرفته و کد یا دارایی اختصاصی TradingView را کپی نمی‌کند.
