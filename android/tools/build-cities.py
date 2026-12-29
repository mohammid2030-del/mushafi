#!/usr/bin/env python3
"""Builds android/assets/cities.js, the offline list behind «اختيار المدينة».

  pip download --no-deps geonamescache==3.0.2        (GeoNames cities15000, CC BY 4.0)
  npm pack cldr-dates-full@49.1.0                    (Unicode CLDR city names)
  python3 -I android/tools/build-cities.py WHEEL TGZ

Places, coordinates and time zones come from GeoNames; the app's own list (prayer-times.js) keeps its
coordinates. A name is shown in a language only from CLDR, from the short table below, or from GeoNames
when its script leaves no real doubt; otherwise the Latin name is shown. All spellings stay searchable.
"""
import difflib, json, re, sys, tarfile, unicodedata, zipfile
from pathlib import Path

LANGS = ['ar', 'ur', 'bn', 'tr', 'fr', 'am', 'ru']
ASSETS = Path(__file__).resolve().parents[1] / 'assets'
MUSLIM = set('SA AE KW QA BH OM YE IQ SY JO LB PS EG SD LY TN DZ MA EH MR SO DJ KM TR IR AF PK BD MY ID BN MV UZ TJ TM KG KZ AZ AL XK BA NE ML SN GM GN SL BF TD NG ET ER CI GA CM TG BJ UG MZ GY SR'.split())
ARAB = set('SA AE KW QA BH OM YE IQ SY JO LB PS EG SD LY TN DZ MA EH MR SO DJ KM IL'.split())
# zone names that older phones do not know yet → the same clock under an older name
ZONES = {'Europe/Kyiv': 'Europe/Kiev', 'Asia/Qostanay': 'Asia/Qyzylorda', 'America/Nuuk': 'America/Godthab', 'America/Ciudad_Juarez': 'America/Denver', 'America/Coyhaique': 'America/Punta_Arenas'}

# zone names CLDR still files its cities under
CLDR_ZONES = {'Europe/Kyiv': 'Europe/Kiev', 'Asia/Kolkata': 'Asia/Calcutta', 'Asia/Ho_Chi_Minh': 'Asia/Saigon', 'Asia/Yangon': 'Asia/Rangoon', 'Asia/Kathmandu': 'Asia/Katmandu', 'America/Argentina/Buenos_Aires': 'America/Buenos_Aires', 'Africa/Asmara': 'Africa/Asmera'}

# name/country: ar, ur, bn, tr, fr, am, ru  ('' = leave to the rules)
# Everyday names the spelling-distance rule would drop.
COMMON = {'Mumbai/IN': ['Bombay'], 'Ho Chi Minh City/VN': ['Saigon'], 'Makkah/SA': ['Mecca'], 'Madinah/SA': ['Medina', 'Al Madinah']}
TABLE = {
 'Hebron/PS': ['الخليل', 'الخلیل', 'হেব্রন', 'El Halil', 'Hébron', 'ኬብሮን', 'Хеврон'],
 'Sulţānah/SA': ['سلطانة', 'سلطانہ', 'সুলতানা', 'Sultanah', 'Sultanah', 'ሱልጣና', 'Султана'],
 'Mumbai/IN': ['مومباي', 'ممبئی', 'মুম্বাই', 'Mumbai', 'Bombay', 'ሙምባይ', 'Мумбаи'],
 'Makkah/SA': ['مكة المكرمة', 'مکہ مکرمہ', 'মক্কা', 'Mekke', 'La Mecque', 'መካ', 'Мекка'],
 'Madinah/SA': ['المدينة المنورة', 'مدینہ منورہ', 'মদিনা', 'Medine', 'Médine', 'መዲና', 'Медина'],
 'Riyadh/SA': ['', '', '', 'Riyad', 'Riyad', '', ''],
 'Jeddah/SA': ['جدة', 'جدہ', 'জেদ্দা', 'Cidde', 'Djeddah', 'ጅዳ', 'Джидда'],
 'Dammam/SA': ['الدمام', 'دمام', 'দাম্মাম', 'Dammam', 'Dammam', '', 'Даммам'],
 'Ta’if/SA': ['الطائف', 'طائف', 'তায়েফ', 'Taif', 'Taëf', '', 'Эт-Таиф'],
 'Jizan/SA': ['جازان', '', '', '', '', '', ''], 'Al Hufūf/SA': ['الهفوف (الأحساء)', '', '', '', '', '', ''],
 'Jerusalem/IL': ['القدس', 'یروشلم (القدس)', 'জেরুজালেম', 'Kudüs', 'Jérusalem', 'እየሩሳሌም', 'Иерусалим'],
 'Gaza/PS': ['غزة', 'غزہ', 'গাজা', 'Gazze', 'Gaza', 'ጋዛ', 'Газа'],
 'Alexandria/EG': ['الإسكندرية', 'اسکندریہ', '', 'İskenderiye', 'Alexandrie', '', 'Александрия'],
 'Damascus/SY': ['', '', '', 'Şam', 'Damas', '', ''], 'Aleppo/SY': ['حلب', 'حلب', '', 'Halep', 'Alep', '', 'Алеппо'],
 'Mosul/IQ': ['الموصل', 'موصل', '', 'Musul', 'Mossoul', '', 'Мосул'], 'Basrah/IQ': ['البصرة', 'بصرہ', '', 'Basra', 'Bassorah', '', 'Басра'],
 'Erbil/IQ': ['أربيل', '', '', 'Erbil', 'Erbil', '', 'Эрбиль'], 'Kirkuk/IQ': ['كركوك', '', '', 'Kerkük', 'Kirkouk', '', 'Киркук'],
 'Najaf/IQ': ['النجف', 'نجف', '', 'Necef', 'Nadjaf', '', 'Эн-Наджаф'], 'Karbala/IQ': ['كربلاء', 'کربلا', '', 'Kerbela', 'Kerbala', '', 'Кербела'],
 'Dubai/AE': ['دبي', 'دبئی', 'দুবাই', 'Dubai', 'Dubaï', 'ዱባይ', 'Дубай'], 'Abu Dhabi/AE': ['أبوظبي', 'ابوظبی', 'আবুধাবি', 'Abu Dabi', 'Abou Dabi', 'አቡዳቢ', 'Абу-Даби'],
 'Sharjah/AE': ['الشارقة', 'شارجہ', 'শারজাহ', 'Şarika', 'Charjah', '', 'Шарджа'], 'Al Ain City/AE': ['العين', '', '', 'El Ayn', 'Al-Aïn', '', 'Эль-Айн'],
 'Kuwait City/KW': ['مدينة الكويت', 'کویت سٹی', 'কুয়েত সিটি', 'Kuveyt', 'Koweït', 'ኩዌት ከተማ', 'Эль-Кувейт'],
 'Al Aḩmadī/KW': ['الأحمدي', '', '', '', '', '', ''], 'Manama/BH': ['المنامة', 'منامہ', '', '', '', '', 'Манама'], 'Fujairah/AE': ['الفجيرة', '', '', '', '', '', ''], 'Ajman/AE': ['عجمان', '', '', '', '', '', ''],
 'Casablanca/MA': ['الدار البيضاء', '', '', 'Kazablanka', 'Casablanca', '', 'Касабланка'], 'Marrakesh/MA': ['مراكش', 'مراکش', '', 'Marakeş', 'Marrakech', '', 'Марракеш'], 'Fes/MA': ['فاس', '', '', 'Fes', 'Fès', '', 'Фес'], 'Tangier/MA': ['طنجة', '', '', 'Tanca', 'Tanger', '', 'Танжер'], 'Agadir/MA': ['أكادير', '', '', '', '', '', ''], 'Oujda/MA': ['وجدة', '', '', '', '', '', ''], 'Mohammedia/MA': ['المحمدية', '', '', '', '', '', ''], 'Settat/MA': ['سطات', '', '', '', '', '', ''], 'Oued Zem/MA': ['وادي زم', '', '', '', '', '', ''],
 'Algiers/DZ': ['الجزائر العاصمة', '', '', 'Cezayir', 'Alger', '', ''], 'Chlef/DZ': ['الشلف', '', '', '', '', '', ''], 'Skikda/DZ': ['سكيكدة', '', '', '', '', '', ''], 'Mostaganem/DZ': ['مستغانم', '', '', '', '', '', ''], 'Touggourt/DZ': ['تقرت', '', '', '', '', '', ''], 'Laghouat/DZ': ['الأغواط', '', '', '', '', '', ''], 'Bou Saâda/DZ': ['بوسعادة', '', '', '', '', '', ''], 'Aïn Oussera/DZ': ['عين وسارة', '', '', '', '', '', ''], 'El Oued/DZ': ['الوادي', '', '', '', '', '', ''],
 'Tripoli/LY': ['', '', '', 'Trablus', 'Tripoli', '', ''], 'Al Khums/LY': ['الخمس', '', '', '', '', '', ''], 'Al Ajaylat/LY': ['العجيلات', '', '', '', '', '', ''], 'Ajdabiya/LY': ['أجدابيا', '', '', '', '', '', ''], 'Sabha/LY': ['سبها', '', '', '', '', '', ''],
 'Khartoum/SD': ['الخرطوم', '', '', 'Hartum', 'Khartoum', '', ''], 'Khartoum North/SD': ['الخرطوم بحري', '', '', '', '', '', ''], 'Kassala/SD': ['كسلا', '', '', '', '', '', ''], 'El Obeid/SD': ['الأبيض', '', '', '', '', '', ''], 'El Daein/SD': ['الضعين', '', '', '', '', '', ''], 'Port Sudan/SD': ['بورتسودان', '', '', '', '', '', ''],
 'Amman/JO': ['عمّان', '', '', '', '', '', ''], 'Zarqa/JO': ['الزرقاء', '', '', '', '', '', ''], 'Ḩayy Khildā/JO': ['خلدا', '', '', '', '', '', ''],
 'Port Said/EG': ['بورسعيد', '', '', '', '', '', ''], 'Luxor/EG': ['الأقصر', '', '', '', '', '', ''], 'Ismailia/EG': ['الإسماعيلية', '', '', '', '', '', ''], 'Al Fayyum/EG': ['الفيوم', '', '', '', '', '', ''], 'Aswān/EG': ['أسوان', '', '', '', '', '', ''], 'Qina/EG': ['قنا', '', '', '', '', '', ''],
 'Tyre/LB': ['صور', '', '', '', '', '', ''], 'Aley/LB': ['عاليه', '', '', '', '', '', ''], 'Tripoli/LB': ['طرابلس', '', '', '', '', '', ''], 'Nabatîyé et Tahta/LB': ['النبطية', '', '', '', '', '', ''],
 'As Samawah/IQ': ['السماوة', '', '', '', '', '', ''], 'Sumayl/IQ': ['سميل', '', '', '', '', '', ''], 'Khasnahzān/IQ': ['كسنزان', '', '', '', '', '', ''], 'Qeładizê/IQ': ['قلعة دزة', '', '', '', '', '', ''], 'Baḥarkah/IQ': ['بحركة', '', '', '', '', '', ''], 'Ţūz Khūrmātū/IQ': ['طوز خورماتو', '', '', '', '', '', ''], 'Soran/IQ': ['سوران', '', '', '', '', '', ''],
 'Al Qāmishlī/SY': ['القامشلي', '', '', '', '', '', ''], 'Ţarţūs/SY': ['طرطوس', '', '', '', '', '', ''], 'Dar‘ā/SY': ['درعا', '', '', '', '', '', ''], 'Borama/SO': ['بورما', '', '', '', '', '', ''], 'Burao/SO': ['برعو', '', '', '', '', '', ''], 'Mogadishu/SO': ['مقديشو', '', '', '', '', '', ''],
 'Tel Aviv/IL': ['تل أبيب', '', '', '', '', '', ''], 'Haifa/IL': ['حيفا', '', '', '', '', '', ''], 'Beersheba/IL': ['بئر السبع', '', '', '', '', '', ''],
 'Mumbai/IN': ['مومباي', '', '', '', '', '', ''], 'Karachi/PK': ['كراتشي', '', '', '', '', '', ''], 'Lahore/PK': ['لاهور', 'لاہور', '', 'Lahor', 'Lahore', '', 'Лахор'], 'Delhi/IN': ['دلهي', 'دہلی', 'দিল্লি', 'Delhi', 'Delhi', '', 'Дели'], 'Ahmedabad/IN': ['أحمد آباد', '', '', '', '', '', ''], 'Chattogram/BD': ['شيتاغونغ', '', 'চট্টগ্রাম', '', '', '', ''],
 'Mashhad/IR': ['مشهد', '', '', 'Meşhed', '', '', ''], 'Isfahan/IR': ['أصفهان', '', '', 'İsfahan', 'Ispahan', '', ''], 'Gaziantep/TR': ['غازي عنتاب', '', '', '', '', '', ''], 'Bursa/TR': ['بورصة', '', '', '', '', '', ''], 'Adana/TR': ['أضنة', '', '', '', '', '', ''], 'İzmir/TR': ['إزمير', '', '', '', '', '', ''], 'Ankara/TR': ['أنقرة', '', '', '', '', '', 'Анкара'],
 'Barcelona/ES': ['برشلونة', '', '', 'Barselona', 'Barcelone', '', 'Барселона'], 'Munich/DE': ['ميونخ', '', '', 'Münih', 'Munich', '', 'Мюнхен'], 'Köln/DE': ['كولونيا', '', '', '', 'Cologne', '', 'Кёльн'], 'Montréal/CA': ['مونتريال', '', '', '', '', '', ''], 'Johannesburg/ZA': ['', '', '', '', '', '', ''], 'Durban/ZA': ['ديربان', '', '', '', '', '', ''], 'Hanoi/VN': ['هانوي', '', '', '', '', '', ''], 'Beijing/CN': ['بكين', '', '', 'Pekin', 'Pékin', '', 'Пекин'], 'Valencia/VE': ['فالنسيا', '', '', '', '', '', ''], 'Chicago/US': ['', '', '', '', '', '', ''], 'Osaka/JP': ['أوساكا', '', '', '', '', '', ''], 'Astana/KZ': ['أستانا', '', '', '', '', '', 'Астана'], 'Lomé/TG': ['لومي', '', '', '', '', '', ''], 'Wuhan/CN': ['ووهان', '', '', '', '', '', ''], 'Dakar/SN': ['داكار', '', '', '', '', '', ''], 'Milan/IT': ['ميلانو', '', '', 'Milano', 'Milan', '', 'Милан'], 'Hamburg/DE': ['هامبورغ', '', '', '', 'Hambourg', '', 'Гамбург'], 'Birmingham/GB': ['برمنغهام', '', '', '', '', '', 'Бирмингем'], 'Manchester/GB': ['مانشستر', '', '', '', '', '', 'Манчестер'], 'Lyon/FR': ['ليون', '', '', '', '', '', 'Лион'], 'Marseille/FR': ['مرسيليا', '', '', 'Marsilya', '', '', 'Марсель'], 'Geneva/CH': ['جنيف', '', '', 'Cenevre', 'Genève', '', 'Женева'],
 'Buraydah/SA': ['بريدة', '', '', '', '', '', ''],
 'Hafar Al-Batin/SA': ['حفر الباطن', '', '', '', '', '', ''],
 'Unaizah/SA': ['عنيزة', '', '', '', '', '', ''],
 'Ad Dawādimī/SA': ['الدوادمي', '', '', '', '', '', ''],
 'Qal‘at Bīshah/SA': ['بيشة', '', '', '', '', '', ''],
 'Bariq/SA': ['بارق', '', '', '', '', '', ''],
 'Rābigh/SA': ['رابغ', '', '', '', '', '', ''],
 'Al Līth/SA': ['الليث', '', '', '', '', '', ''],
 'Abū ‘Arīsh/SA': ['أبو عريش', '', '', '', '', '', ''],
 'Ţurayf/SA': ['طريف', '', '', '', '', '', ''],
 'Al Karama/AE': ['الكرامة', '', '', '', '', '', ''],
 'Ţarīf Kalbā/AE': ['كلباء', '', '', '', '', '', ''],
 'Lusail/QA': ['لوسيل', '', '', '', '', '', ''],
 'Ar Rayyān/QA': ['الريان', '', '', '', '', '', ''],
 'Al Jahrā’/KW': ['الجهراء', '', '', '', '', '', ''],
 'Al Muharraq/BH': ['المحرق', '', '', '', '', '', ''],
 'Şalālah/OM': ['صلالة', '', '', '', '', '', ''],
 '‘Ibrī/OM': ['عبري', '', '', '', '', '', ''],
 'Şaḩam/OM': ['صحم', '', '', '', '', '', ''],
 'Bidbid/OM': ['بدبد', '', '', '', '', '', ''],
 'Badīyah/OM': ['بدية', '', '', '', '', '', ''],
 'Sayyān/YE': ['سيان', '', '', '', '', '', ''],
 'Suez/EG': ['السويس', '', '', '', '', '', ''],
 'Madīnat an Naşr/EG': ['مدينة نصر', '', '', '', '', '', ''],
 'Kom Ombo/EG': ['كوم أمبو', '', '', '', '', '', ''],
 '6th of October City/EG': ['مدينة 6 أكتوبر', '', '', '', '', '', ''],
 'Al Khuşūş/EG': ['الخصوص', '', '', '', '', '', ''],
 'Rabat/MA': ['الرباط', '', '', '', '', '', ''],
 'Temara/MA': ['تمارة', '', '', '', '', '', ''],
 'Berrechid/MA': ['برشيد', '', '', '', '', '', ''],
 'Khemisset/MA': ['الخميسات', '', '', '', '', '', ''],
 'Inezgane/MA': ['إنزكان', '', '', '', '', '', ''],
 'Ksar El Kebir/MA': ['القصر الكبير', '', '', '', '', '', ''],
 'Taourirt/MA': ['تاوريرت', '', '', '', '', '', ''],
 'Ait Melloul/MA': ['آيت ملول', '', '', '', '', '', ''],
 'Sidi Slimane/MA': ['سيدي سليمان', '', '', '', '', '', ''],
 'Guercif/MA': ['جرسيف', '', '', '', '', '', ''],
 'El Kelaa des Srarhna/MA': ['قلعة السراغنة', '', '', '', '', '', ''],
 'Al Fqih Ben Çalah/MA': ['الفقيه بن صالح', '', '', '', '', '', ''],
 'Sétif/DZ': ['سطيف', '', '', '', '', '', ''],
 'El Eulma/DZ': ['العلمة', '', '', '', '', '', ''],
 'Aïn Beïda/DZ': ['عين البيضاء', '', '', '', '', '', ''],
 'Messaad/DZ': ['مسعد', '', '', '', '', '', ''],
 'Aflou/DZ': ['أفلو', '', '', '', '', '', ''],
 'La Marsa/TN': ['المرسى', '', '', '', '', '', ''],
 'Ben Gardane/TN': ['بنقردان', '', '', '', '', '', ''],
 'Moknine/TN': ['المكنين', '', '', '', '', '', ''],
 'Ksar Hellal/TN': ['قصر هلال', '', '', '', '', '', ''],
 'Korba/TN': ['قربة', '', '', '', '', '', ''],
 'Tarhuna/LY': ['ترهونة', '', '', '', '', '', ''],
 'Tājūrā’/LY': ['تاجوراء', '', '', '', '', '', ''],
 'Al Manāqil/SD': ['المناقل', '', '', '', '', '', ''],
 'Dilling/SD': ['الدلنج', '', '', '', '', '', ''],
 'Ad Douiem/SD': ['الدويم', '', '', '', '', '', ''],
 'Islamabad/PK': ['إسلام آباد', 'اسلام آباد', 'ইসলামাবাদ', 'İslamabad', '', '', 'Исламабад'],
 'Medan/ID': ['ميدان', '', '', '', '', '', ''], 'Quito/EC': ['كيتو', '', '', '', '', '', ''],
 'Saḩar/YE': ['الشحر', '', '', '', '', '', ''],
 'Mocha/YE': ['المخا', '', '', '', '', '', ''],
 'Ras Al Khaimah/AE': ['رأس الخيمة', '', '', '', '', '', ''],
 'As Saţwah/AE': ['السطوة', '', '', '', '', '', ''],
}
CYR = dict(zip('абвгдеёжзийклмнопрстуфхцчшщъыьэюя', 'a b v g d e yo zh z i y k l m n o p r s t u f kh ts ch sh shch  y  e yu ya'.split(' ')))

def plain(t): return ''.join(c for c in unicodedata.normalize('NFD', t) if not unicodedata.combining(c)).lower()
def latin(c):
    """GeoNames writes Arabic places with dots and macrons (Ḩamāh); people read and type Hamah."""
    out = ''
    for ch in re.sub('[‘’ʿʾ`]', '', c['name']) if c['countrycode'] in ARAB else c['name']:
        d = unicodedata.normalize('NFD', ch)
        drop = {'\u0304', '\u0323', '\u0331', '\u032e'} | ({'\u0327'} if c['countrycode'] in ARAB | {'IR', 'AF', 'PK'} else set())
        out += unicodedata.normalize('NFC', ''.join(x for x in d if x not in drop))
    return out
def pick_ar(c):
    a = [re.sub('[ً-ْ]', '', x).replace('ٱ', 'ا').strip() for x in c['alternatenames'] if re.fullmatch('[ء-غف-يًٌٍَُِّْآ \\-]+', x)]
    if not a: return ''
    def cost(x):
        s = 0
        if 'والاية' in x: s += 6
        if re.search('(^| )(ولاية|محافظة|مدينة|شعبية|إمارة|استان|قرية|مركز|ناحية|مخيم|حي|جزيرة|بلدية|منطقة|قضاء|دائرة) ', x): s += 6
        if re.search('ى( |$)', x) and re.sub('ى( |$)', r'ي\1', x) in a: s += 3
        if 'ى' in x[:-1] or re.search('^ئ|[كق]ة[ر]|(.)\\1\\1', x): s += 5
        if x.endswith('ه') and c['countrycode'] in ARAB: s += 2
        if x[0] == 'ا' and x[:2] != 'ال' and any(y != x and re.sub('[أإآ]', 'ا', y) == x for y in a): s += 2
        if x[:2] != 'ال' and any(y in ('ال' + x, 'ال' + x[:-1] + 'ة') for y in a): s += 3
        if len(c['alternatenames']) and '-' in x: s += 1
        return s + len(x) / 100
    return min(a, key=cost)
def pick_ru(c):
    a = [x for x in c['alternatenames'] if re.fullmatch('[А-ЯЁа-яё \\-]+', x) and x[0].isupper()]
    if not a or c['countrycode'] not in ('RU', 'BY', 'KZ', 'KG', 'UZ', 'TJ', 'TM', 'AZ', 'AM', 'GE', 'MD'): return ''
    want = plain(c['name'])
    def like(x): return difflib.SequenceMatcher(None, ''.join(CYR.get(ch, ch) for ch in x.lower()), want).ratio()
    best = max(a, key=lambda x: (round(like(x), 2), len(x)))      # «Казань» before «Казан»
    return best if len(a) == 1 or like(best) > .72 else ''
def pick_ur(c):
    a = [x for x in c['alternatenames'] if re.fullmatch('[؀-ۿ \\-]+', x)]
    sure = [x for x in a if re.search('[ہےٹڈڑں]', x) and x[0] != 'ئ' and not re.search('[ًٌٍَُِّْ]', x)]
    if sure: return min(sure, key=len)
    return min((x for x in a if re.search('[پچگکی]', x)), key=len, default='') if c['countrycode'] in ('PK', 'IN') else ''
def pick_only(c, pattern):
    a = [x for x in c['alternatenames'] if re.fullmatch(pattern, x)]
    return a[0] if len(a) == 1 and 'জেলা' not in a[0] else ''

def main(wheel, tgz):
    data = json.loads(zipfile.ZipFile(wheel).read('geonamescache/data/cities15000.json')).values()
    tar = tarfile.open(tgz); cldr = {}
    for l in ['en'] + LANGS:
        root = json.load(tar.extractfile(f'package/main/{l}/timeZoneNames.json'))['main'][l]['dates']['timeZoneNames']['zone']; flat = {}
        def walk(o, p):
            for k, v in o.items():
                if k == 'exemplarCity': flat[p] = v
                elif isinstance(v, dict): walk(v, p + '/' + k if p else k)
        walk(root, ''); cldr[l] = flat
    # CLDR names a zone's city; use it only for the city of that very name
    by_zone = {}
    for zone in set().union(*cldr.values()): by_zone[zone] = plain(cldr['en'].get(zone) or zone.split('/')[-1].replace('_', ' '))
    keep = sorted((c for c in data if c['population'] >= 50000 or (c['population'] >= 15000 and c['countrycode'] in MUSLIM)), key=lambda c: -c['population'])
    own = {}
    for n, la, lo, z in re.findall(r"\['([^']+)',([-\d.]+),([-\d.]+),'([^']+)'\]", re.search(r'const prayerCities=(.*?);\n', (ASSETS / 'prayer-times.js').read_text()).group(1)): own[n] = (float(la), float(lo), z)
    places = {}; used, seen_table, zones, ccs, rows, taken = set(), set(), [], [], [], set()
    for c in keep:
        if c['name'] == 'West Jerusalem': continue                 # Jerusalem itself is in the list
        key = f"{c['name']}/{c['countrycode']}"; hand = TABLE.get(key) if key not in seen_table else None
        if hand: seen_table.add(key)
        zone = c['timezone']; names = {}; zone = CLDR_ZONES.get(zone, zone)
        match = by_zone.get(zone) == plain(latin(c)).replace(' city', '') and zone not in taken
        if match: taken.add(zone)
        rules = {'ar': pick_ar(c), 'ur': pick_ur(c), 'bn': pick_only(c, '[ঀ-৿ \\-]+'), 'tr': '', 'fr': '', 'am': pick_only(c, '[ሀ-፿ \\-]+'), 'ru': pick_ru(c)}
        for i, l in enumerate(LANGS): names[l] = (hand and hand[i]) or (match and cldr[l].get(zone)) or rules[l] or ''
        if not names['ur']: names['ur'] = names['ar'].replace('ي', 'ی').replace('ك', 'ک') if names['ar'] else ''
        la, lo = round(c['latitude'], 3), round(c['longitude'], 3); lat = latin(c)
        zone = ZONES.get(c['timezone'], c['timezone'])
        for n, (a, b, z) in own.items():                       # the app's own cities keep their coordinates
            if n not in used and abs(a - la) < .15 and abs(b - lo) < .15 and (names['ar'].replace('ّ', '').startswith(n.replace('ّ', '')) or n in names['ar'] or names['ar'].endswith(n)): la, lo, zone = a, b, z; used.add(n)
        shown = {lat, *names.values()}
        extra = [x for x in c['alternatenames'] if x not in shown and len(x) < 28 and (re.match('[A-ZÀ-ʯ]', x) and not x.isupper() or re.match('[؀-ۿঀ-৿ሀ-፿Ѐ-ӿ]', x))]
        norm, alias = {plain(x) for x in shown}, []
        for x in (y.replace('`', "'") for y in ([c['name']] if c['name'] != lat else []) + extra):
            p = plain(x)
            if p in norm: continue
            norm.add(p); alias.append((0 if re.match('[؀-ۿ]', x) else 1 if re.match('[ঀ-৿ሀ-፿Ѐ-ӿ]', x) else 2, x))
        alias = [x for _, x in sorted(alias, key=lambda t: (t[0], -difflib.SequenceMatcher(None, plain(t[1]), plain(lat)).ratio() if t[0] == 2 else 0))][:16 if c['countrycode'] in ARAB or c['population'] > 1000000 else 5]
        spot = (c['countrycode'], names['ar'] or lat)              # the same place listed twice
        if any(abs(a - la) < .3 and abs(b - lo) < .3 for a, b in places.get(spot, [])): continue
        places.setdefault(spot, []).append((la, lo))
        if zone not in zones: zones.append(zone)
        if c['countrycode'] not in ccs: ccs.append(c['countrycode'])
        region = c['admin1code'] if c['countrycode'] == 'US' else ''
        alias += COMMON.get(f"{lat}/{c['countrycode']}", [])
        row = [lat, f'{la}', f'{lo}', str(zones.index(zone)), str(ccs.index(c['countrycode'])), region] + [names[l] if names[l] != lat else '' for l in LANGS] + ['~'.join(alias)]
        assert not any(ch in f for f in row for ch in '|\n\\`'), row
        rows.append('|'.join(row).rstrip('|'))
    assert not set(TABLE) - seen_table, set(TABLE) - seen_table
    print(len(rows), 'cities;', len(zones), 'zones; app cities not matched:', set(own) - used)
    text = "'use strict';\n/* Offline city list, made by tools/build-cities.py. Places and names: GeoNames (geonames.org), CC BY 4.0;\n   city names also from Unicode CLDR. Largest first: latin|lat|lon|zone|country|region|" + '|'.join(LANGS) + "|other spellings */\n"
    text += 'const cityData=' + json.dumps({'zones': zones, 'countries': ccs}, separators=(',', ':')) + ';\ncityData.rows=`' + '\n'.join(rows) + '`;\n'
    (ASSETS / 'cities.js').write_text(text, encoding='utf8')
main(*sys.argv[1:3])
