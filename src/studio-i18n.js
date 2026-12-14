import {phrase,languageCodes} from './localization.js?v=3.0.0';
const rows=`
guide|Download PDF tutorial|Download do Tutorial em PDF|Descargar el tutorial en PDF|Télécharger le tutoriel PDF|PDF ट्यूटोरियल डाउनलोड करें|تنزيل الدليل بصيغة PDF|下载 PDF 教程|পিডিএফ টিউটোরিয়াল ডাউনলোড করুন|Скачать руководство в PDF|Unduh panduan PDF
by|Created by:|Criado por:|Creado por:|Créé par :|निर्माता:|إعداد:|创建者：|নির্মাতা:|Автор:|Dibuat oleh:
more|More products at:|Mais Produtos em:|Más productos en:|Autres produits :|अन्य उत्पाद:|المزيد من المنتجات:|更多产品：|আরও পণ্য:|Другие продукты:|Produk lainnya:
studio|Web tools|Ferramentas web|Herramientas web|Outils web|वेब उपकरण|أدوات الويب|网页工具|ওয়েব টুল|Веб-инструменты|Alat web
pulse|My dashboard|O meu painel|Mi panel|Mon tableau de bord|मेरा डैशबोर्ड|لوحتي|我的仪表板|আমার ড্যাশবোর্ড|Моя панель|Dasbor saya
charts|Technical analysis|Análise técnica|Análisis técnico|Analyse technique|तकनीकी विश्लेषण|التحليل الفني|技术分析|প্রযুক্তিগত বিশ্লেষণ|Технический анализ|Analisis teknis
radar|Token radar|Radar de tokens|Radar de tokens|Radar de jetons|टोकन रडार|رادار الرموز|代币雷达|টোকেন রাডার|Радар токенов|Radar token
fund|Portfolio|Portefólio|Cartera|Portefeuille|पोर्टफोलियो|المحفظة|投资组合|পোর্টফোলিও|Портфель|Portofolio
monitor|Whale alerts|Alertas de baleias|Alertas de ballenas|Alertes baleines|व्हेल अलर्ट|تنبيهات الحيتان|巨鲸提醒|হোয়েল সতর্কতা|Оповещения о китах|Peringatan paus
economy|DeFi & macro|DeFi e macroeconomia|DeFi y macroeconomía|DeFi et macroéconomie|DeFi और अर्थव्यवस्था|التمويل اللامركزي والاقتصاد|DeFi 与宏观经济|DeFi ও অর্থনীতি|DeFi и экономика|DeFi dan ekonomi
load|Update data|Atualizar dados|Actualizar datos|Actualiser les données|डेटा अपडेट करें|تحديث البيانات|更新数据|তথ্য হালনাগাদ|Обновить данные|Perbarui data
auto|Auto refresh|Atualização automática|Actualización automática|Actualisation automatique|स्वतः अपडेट|تحديث تلقائي|自动刷新|স্বয়ংক্রিয় আপডেট|Автообновление|Pembaruan otomatis
off|Off|Desligado|Desactivado|Désactivé|बंद|متوقف|关闭|বন্ধ|Выкл.|Nonaktif
alerts|Browser notifications|Notificações do navegador|Notificaciones del navegador|Notifications du navigateur|ब्राउज़र सूचनाएँ|إشعارات المتصفح|浏览器通知|ব্রাউজার বিজ্ঞপ্তি|Уведомления браузера|Notifikasi peramban
busy|Updating…|A atualizar…|Actualizando…|Actualisation…|अपडेट जारी…|جار التحديث…|正在更新…|আপডেট হচ্ছে…|Обновление…|Memperbarui…
live|Select Real data to query providers.|Seleciona Dados reais para consultar as fontes.|Selecciona Datos reales para consultar las fuentes.|Sélectionnez Données réelles pour interroger les sources.|स्रोत देखने के लिए वास्तविक डेटा चुनें।|اختر البيانات الحقيقية للاستعلام.|请选择真实数据以查询来源。|উৎস দেখতে আসল তথ্য বাছুন।|Выберите реальные данные для запросов.|Pilih data nyata untuk mengakses sumber.
visible|Updates only while this panel is visible.|Só atualiza enquanto este painel estiver visível.|Solo se actualiza con el panel visible.|Actualisation uniquement si le panneau est visible.|केवल पैनल दिखने पर अपडेट।|يتم التحديث أثناء ظهور اللوحة فقط.|仅在此面板可见时更新。|প্যানেল দৃশ্যমান থাকলেই আপডেট হবে।|Обновляется только на видимой панели.|Pembaruan hanya saat panel terlihat.
heat|Market heatmap|Mapa de calor|Mapa de calor|Carte thermique|हीटमैप|خريطة حرارية|热力图|হিটম্যাপ|Тепловая карта|Peta panas
outliers|Unusual moves|Movimentos invulgares|Movimientos inusuales|Mouvements inhabituels|असामान्य बदलाव|تحركات غير معتادة|异常波动|অস্বাভাবিক পরিবর্তন|Необычные движения|Pergerakan tidak biasa
summary|Market brief|Resumo do mercado|Resumen del mercado|Synthèse du marché|बाज़ार सारांश|ملخص السوق|市场简报|বাজারের সারাংশ|Обзор рынка|Ringkasan pasar
median|Median|Mediana|Mediana|Médiane|माध्यिका|الوسيط|中位数|মধ্যক|Медиана|Median
rising|Rising|Em alta|Al alza|En hausse|बढ़ते|صاعدة|上涨|ঊর্ধ্বমুখী|Растут|Naik
news|Headlines|Manchetes|Titulares|À la une|सुर्खियाँ|العناوين|新闻标题|শিরোনাম|Заголовки|Berita
report|Export report|Exportar relatório|Exportar informe|Exporter le rapport|रिपोर्ट निर्यात|تصدير التقرير|导出报告|রিপোর্ট রপ্তানি|Экспорт отчёта|Ekspor laporan
print|Print / PDF|Imprimir / PDF|Imprimir / PDF|Imprimer / PDF|प्रिंट / PDF|طباعة / PDF|打印 / PDF|প্রিন্ট / PDF|Печать / PDF|Cetak / PDF
pools|New Ethereum pools|Novas pools Ethereum|Nuevos pools de Ethereum|Nouveaux pools Ethereum|नए Ethereum पूल|مجمعات إيثريوم الجديدة|以太坊新池|নতুন Ethereum পুল|Новые пулы Ethereum|Pool Ethereum baru
check|Check contract|Verificar contrato|Ver contrato|Vérifier le contrat|अनुबंध जाँचें|فحص العقد|检查合约|চুক্তি পরীক্ষা|Проверить контракт|Periksa kontrak
risk|Risk indicators, not proof of manipulation or safety.|Indicadores de risco, não provam manipulação nem segurança.|Los indicadores no prueban manipulación ni seguridad.|Ces indices ne prouvent ni sécurité ni manipulation.|संकेत सुरक्षा या हेरफेर का प्रमाण नहीं हैं।|المؤشرات لا تثبت التلاعب أو الأمان.|风险指标不能证明操纵或安全。|ইঙ্গিত নিরাপত্তা বা কারসাজির প্রমাণ নয়।|Индикаторы не доказывают манипуляцию или безопасность.|Indikator bukan bukti manipulasi atau keamanan.
ratio|Volume spike|Pico de volume|Pico de volumen|Pic de volume|मात्रा उछाल|ارتفاع الحجم|成交量激增|লেনদেন বৃদ্ধি|Всплеск объёма|Lonjakan volume
support|Support|Suporte|Soporte|Support|समर्थन|الدعم|支撑|সাপোর্ট|Поддержка|Dukungan
resistance|Resistance|Resistência|Resistencia|Résistance|प्रतिरोध|المقاومة|阻力|রেজিস্ট্যান্স|Сопротивление|Resistansi
trend|Trend|Tendência|Tendencia|Tendance|रुझान|الاتجاه|趋势|প্রবণতা|Тренд|Tren
units|Units|Unidades|Unidades|Unités|इकाइयाँ|الوحدات|数量|পরিমাণ|Количество|Unit
cost|Entry price|Preço de entrada|Precio de entrada|Prix d’entrée|प्रवेश मूल्य|سعر الدخول|买入价|ক্রয়মূল্য|Цена входа|Harga masuk
target|Target price|Preço simulado|Precio simulado|Prix simulé|लक्षित मूल्य|السعر المستهدف|模拟价格|লক্ষ্যমূল্য|Целевая цена|Harga simulasi
simulate|Simulator|Simulador|Simulador|Simulateur|सिम्युलेटर|المحاكي|模拟器|সিমুলেটর|Симулятор|Simulator
add|Add position|Adicionar posição|Añadir posición|Ajouter une position|पोज़िशन जोड़ें|إضافة مركز|添加持仓|পজিশন যোগ করুন|Добавить позицию|Tambah posisi
partial|Partial valuation|Avaliação parcial|Valoración parcial|Valorisation partielle|आंशिक मूल्यांकन|تقييم جزئي|部分估值|আংশিক মূল্যায়ন|Частичная оценка|Valuasi parsial
public|Public address|Endereço público|Dirección pública|Adresse publique|सार्वजनिक पता|عنوان عام|公开地址|পাবলিক ঠিকানা|Публичный адрес|Alamat publik
native|Native balance only|Apenas saldo nativo|Solo saldo nativo|Solde natif uniquement|केवल मूल शेष|الرصيد الأصلي فقط|仅原生币余额|শুধু মূল ব্যালেন্স|Только нативный баланс|Hanya saldo asli
min|Minimum USD|Mínimo em USD|Mínimo en USD|Minimum USD|न्यूनतम USD|الحد الأدنى بالدولار|最低美元|সর্বনিম্ন USD|Минимум USD|Minimum USD
inflow|Exchange inflow|Entrada em corretora|Entrada en exchange|Entrée en bourse|एक्सचेंज में आवक|إيداع في منصة|交易所流入|এক্সচেঞ্জে প্রবেশ|Приток на биржу|Masuk bursa
outflow|Exchange outflow|Saída de corretora|Salida de exchange|Sortie de bourse|एक्सचेंज से निकासी|سحب من منصة|交易所流出|এক্সচেঞ্জ থেকে বের হয়েছে|Отток с биржи|Keluar bursa
internal|Between exchanges|Entre corretoras|Entre exchanges|Entre plateformes|एक्सचेंज के बीच|بين المنصات|交易所之间|এক্সচেঞ্জের মধ্যে|Между биржами|Antarbursa
unknown|Unclassified|Sem classificação|Sin clasificar|Non classé|अवर्गीकृत|غير مصنف|未分类|শ্রেণিবিহীন|Без категории|Tanpa kategori
label|Local label|Etiqueta local|Etiqueta local|Étiquette locale|स्थानीय नाम|تسمية محلية|本地标签|স্থানীয় নাম|Локальная метка|Label lokal
exchange|Exchange|Corretora|Exchange|Plateforme|एक्सचेंज|منصة تداول|交易所|এক্সচেঞ্জ|Биржа|Bursa
save|Save|Guardar|Guardar|Enregistrer|सहेजें|حفظ|保存|সংরক্ষণ|Сохранить|Simpan
none|No observations|Sem observações|Sin observaciones|Aucune observation|कोई डेटा नहीं|لا توجد بيانات|暂无数据|তথ্য নেই|Нет данных|Belum ada data
usdc|USDC only · network feed unavailable|Apenas USDC · consulta global indisponível|Solo USDC · red no disponible|USDC uniquement · flux global indisponible|केवल USDC · नेटवर्क फ़ीड अनुपलब्ध|USDC فقط · بيانات الشبكة غير متاحة|仅 USDC · 全网数据不可用|শুধু USDC · নেটওয়ার্ক তথ্য নেই|Только USDC · общая лента недоступна|Hanya USDC · data jaringan tidak tersedia
venue|Venue|Mercado|Mercado|Marché|बाज़ार|السوق|市场|বাজার|Площадка|Bursa
minutes|Interval|Intervalo|Intervalo|Intervalle|अंतराल|الفاصل الزمني|周期|সময়কাল|Интервал|Interval
notice|Only indexed transfers with quotes. Current estimates are not historical prices or proof of trading.|Só transferências indexadas com cotação. As estimativas atuais não são preços históricos nem provam negociações.|Solo transferencias indexadas con precio. La estimación actual no es histórica ni demuestra una compraventa.|Transferts indexés avec cours uniquement. Les estimations actuelles ne sont pas des cours historiques et ne prouvent pas une vente.|केवल भाव सहित अनुक्रमित ट्रांसफ़र। मौजूदा अनुमान पुराने मूल्य या व्यापार का प्रमाण नहीं है।|تحويلات مفهرسة بأسعار فقط. التقدير الحالي ليس سعرًا تاريخيًا أو دليل تداول.|仅显示有报价的已索引转账。当前估值不是历史价格，也不证明交易。|শুধু দরের তথ্যসহ সূচিভুক্ত স্থানান্তর। বর্তমান হিসাব ঐতিহাসিক দাম বা কেনাবেচার প্রমাণ নয়।|Только индексированные переводы с котировками. Текущая оценка не является исторической ценой или доказательством сделки.|Hanya transfer terindeks dengan harga. Estimasi terbaru bukan harga historis atau bukti transaksi jual beli.
origin|Source|Fonte|Fuente|Source|स्रोत|المصدر|来源|উৎস|Источник|Sumber
`.trim().split('\n');
const map=new Map(rows.map(line=>{const [key,...v]=line.split('|');if(v.length!==10)throw Error(key);return [key,v];}));
export const word=(lang,key)=>map.get(key)?.[languageCodes.indexOf(lang)]??phrase(lang,key,({Price:'Preço',Amount:'Montante',Remove:'Remover',Volume:'Volume',Chain:'Cadeia',Asset:'Ativo',Balance:'Saldo',Liquidity:'Liquidez',Assistant:'Assistente'})[key]);
