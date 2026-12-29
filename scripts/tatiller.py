"""Takvimlerde gösterilen resmî tatilleri hazırlar.

Türkiye ile site/veri/duraklar/ altındaki her ülke için bu yıl ve sonraki iki yılın resmî tatillerini
`holidays` kütüphanesinden okur ve site/veri/tatiller.json dosyasına yazar. Türkiye'nin adları Türkçe,
diğer ülkelerinkiler sık geçenler Türkçeye çevrilerek, kalanlar İngilizce yazılır.
Dinî bayramların tarihleri (Ramazan, Kurban vb.) kütüphanenin tahminidir; resmî ilanla bir gün kayabilir.
Çalıştırma: pip install holidays && python -m scripts.tatiller
"""
import datetime
import json
import pathlib
import re

import holidays

ROOT = pathlib.Path(__file__).resolve().parent.parent
VERI = ROOT / "site" / "veri"

TRC = {
    "New Year's Day": "Yılbaşı", "New Year's Eve": "Yılbaşı gecesi", "Christmas Day": "Noel", "Christmas Eve": "Noel arifesi",
    "Second Day of Christmas": "Noel'in ikinci günü", "Boxing Day": "Noel'in ikinci günü", "Saint Stephen's Day": "Aziz Stefanos Günü",
    "Labor Day": "İşçi Bayramı", "International Workers' Day": "İşçi Bayramı", "International Labor Day": "İşçi Bayramı",
    "May Day": "1 Mayıs", "Worker's Day": "İşçi Bayramı", "National Labor Day": "İşçi Bayramı",
    "Good Friday": "Kutsal Cuma", "Easter Monday": "Paskalya Pazartesisi", "Easter Sunday": "Paskalya", "Easter": "Paskalya",
    "Holy Saturday": "Kutsal Cumartesi", "Maundy Thursday": "Kutsal Perşembe (Paskalya öncesi)", "Pentecost": "Pentekost (Hamsin Yortusu)", "Pentecost Monday": "Pentekost Pazartesisi",
    "Whit Monday": "Pentekost Pazartesisi", "Ascension Day": "İsa'nın Göğe Yükselişi", "Corpus Christi": "Kutsal Beden Bayramı (Corpus Christi)",
    "All Saints' Day": "Tüm Azizler Günü", "All Souls' Day": "Ölüler Günü", "Epiphany": "Üç Kral Yortusu",
    "Assumption Day": "Meryem Ana'nın Göğe Kabulü", "Assumption Of Mary Day": "Meryem Ana'nın Göğe Kabulü", "Feast of the Assumption": "Meryem Ana'nın Göğe Kabulü",
    "Immaculate Conception": "Meryem Ana'nın Lekesiz Doğuşu", "Feast of the Immaculate Conception": "Meryem Ana'nın Lekesiz Doğuşu",
    "National Day": "Ulusal Bayram", "Independence Day": "Bağımsızlık Günü", "Constitution Day": "Anayasa Günü",
    "Victory Day": "Zafer Günü", "Liberation Day": "Kurtuluş Günü", "Republic Day": "Cumhuriyet Günü", "Statehood Day": "Devlet Günü",
    "Midsummer Day": "Yaz Ortası Günü", "Midsummer Eve": "Yaz Ortası arifesi", "Children's Day": "Çocuk Bayramı",
    "Mother's Day": "Anneler Günü", "Father's Day": "Babalar Günü", "Armistice Day": "Ateşkes Günü", "Remembrance Day": "Anma Günü",
    "Memorial Day": "Anma Günü", "Thanksgiving Day": "Şükran Günü", "German Unity Day": "Alman Birliği Günü", "King's Day": "Kral Günü",
    "Reformation Day": "Reform Günü", "Europe Day": "Avrupa Günü", "Freedom Day": "Özgürlük Günü", "Unity Day": "Birlik Günü",
    "Eid al-Fitr": "Ramazan Bayramı", "Eid al-Adha": "Kurban Bayramı", "Eid al-Fitr Holiday": "Ramazan Bayramı tatili",
    "Eid al-Adha Holiday": "Kurban Bayramı tatili", "Eid al-Fitr Second Day": "Ramazan Bayramı 2. gün", "Day of Arafah": "Arefe",
    "Islamic New Year": "Hicri Yılbaşı", "Prophet's Birthday": "Mevlid Kandili", "Isra' and Mi'raj": "Miraç Kandili",
    "Lunar New Year": "Ay Yeni Yılı", "Chinese New Year": "Çin Yeni Yılı", "Korean New Year": "Kore Yeni Yılı",
    "Vesak Day": "Vesak (Buda Günü)", "Buddha's Birthday": "Buda'nın Doğum Günü", "Diwali": "Divali (Işık Bayramı)",
    "International Women's Day": "Dünya Kadınlar Günü", "Day off": "Ek tatil günü", "Substitute Holiday": "Telafi tatili",
    "National Holiday": "Ulusal tatil", "Canada Day": "Kanada Günü", "Jan Hus Day": "Jan Hus Günü",
}

# Kalan İngilizce adların doğal Türkçe karşılıkları (mekanik çeviri değil). Yeni bir ad İngilizce gelirse buraya eklenir.
TRC_EK = {
    '29 of Lunar New Year': 'Ay Yeni Yılı arifesi',
    "Alternative holiday for Buddha's Birthday": "Buda'nın Doğum Günü yerine tatil",
    'Alternative holiday for Christmas Day': 'Noel yerine tatil',
    'Alternative holiday for Chuseok': 'Chuseok yerine tatil',
    'Alternative holiday for Constitution Day': 'Anayasa Günü yerine tatil',
    'Alternative holiday for Hangul Day': 'Hangul Günü yerine tatil',
    'Alternative holiday for Independence Movement Day': 'Bağımsızlık Hareketi Günü yerine tatil',
    'Alternative holiday for Korean New Year': 'Kore Yeni Yılı yerine tatil',
    'Alternative holiday for Labor Day': 'İşçi Bayramı yerine tatil',
    'Alternative holiday for Liberation Day': 'Kurtuluş Günü yerine tatil',
    'Alternative holiday for National Foundation Day': 'Ulusal Kuruluş Günü yerine tatil',
    'Amazigh New Year': 'Amazig (Berberi) Yeni Yılı',
    'Anti-Fascist Struggle Day': 'Faşizme Karşı Mücadele Günü',
    'Armed Forces Day': 'Silahlı Kuvvetler Günü',
    'Asarnha Bucha': 'Asalha Puja (Budist bayramı)',
    'Autumnal Equinox Day': 'Sonbahar Ekinoksu',
    'Bridge Public Holiday': 'Köprü tatili',
    'Buddhist Lent Day': 'Budist Perhiz Başlangıcı',
    'Chakri Memorial Day': 'Chakri Hanedanı Anma Günü',
    'Chuseok': 'Chuseok (Kore Hasat Bayramı)',
    'Columbus Day': 'Kolomb Günü',
    'Coming of Age Day': 'Reşit Olma Günü',
    'Commerce Day': 'Ticaret Günü',
    'Constitutional Assembly Convocation Day': 'Kurucu Meclis Günü',
    'Coptic Christmas Day': 'Kıpti Noeli',
    'Coronation Day': 'Taç Giyme Günü',
    'Culture Day': 'Kültür Günü',
    'Day of Dew and Saint John': 'Aziz Yahya Günü (Rasa)',
    'Day of Family Sanctity and Respect for Parents': 'Aile ve Anne Babaya Saygı Günü',
    'Day of Our Lady of the Seven Sorrows': 'Yedi Acılı Meryem Ana Günü',
    'Day of Portugal, Camões, and the Portuguese Communities': 'Portekiz Günü',
    'Day of Remembrance for the Dead': 'Ölüleri Anma Günü',
    'Day of Restoration of Independence of Lithuania': 'Litvanya Bağımsızlığının Yeniden Kuruluşu',
    'Day of Restoration of the State of Lithuania': 'Litvanya Devletinin Yeniden Kuruluşu',
    'Day of Silence': 'Sessizlik Günü (Nyepi)',
    'Day of Slavonic Alphabet, Bulgarian Enlightenment and Culture': 'Slav Alfabesi ve Bulgar Kültürü Günü',
    'Day of Uprising Against Occupation': 'İşgale Karşı Ayaklanma Günü',
    'Day of Victory over Fascism': 'Faşizme Karşı Zafer Günü',
    'Day of the Establishment of the Slovak Republic': "Slovak Cumhuriyeti'nin Kuruluşu",
    'Devlet Günü': 'Devlet Günü',
    'Divali': 'Divali (Işık Bayramı)',
    'Dormition of the Mother of God': "Meryem Ana'nın Uykuya Dalışı",
    "Emperor's Birthday": 'İmparatorun Doğum Günü',
    "Epiphany (Three Kings' Day and Orthodox Christmas)": 'Üç Kral Yortusu ve Ortodoks Noeli',
    'Feast of Saint Joseph': 'Aziz Yusuf Günü',
    "Feast of Saint Paul's Shipwreck": "Aziz Pavlus'un Gemi Kazası Günü",
    'Feast of Saint Peter and Saint Paul': 'Aziz Petrus ve Aziz Pavlus Günü',
    'Fifth Day of Lunar New Year': 'Ay Yeni Yılı 5. gün',
    'First Day of Summer': 'Yazın İlk Günü',
    'Foundation Day': 'Kuruluş Günü',
    'Fourth Day of Lunar New Year': 'Ay Yeni Yılı 4. gün',
    'Glorifying Mother of God': "Meryem Ana'yı Yüceltme Günü",
    'Green March': 'Yeşil Yürüyüş Günü',
    'Green Monday': 'Temiz Pazartesi (Büyük Perhiz başlangıcı)',
    'Greenery Day': 'Yeşillik Günü',
    'HM King Bhumibol Adulyadej Memorial Day': 'Kral Bhumibol Anma Günü',
    "HM King Bhumibol Adulyadej the Great's Birthday": "Kral Bhumibol'un Doğum Günü",
    'HM King Chulalongkorn Memorial Day': 'Kral Chulalongkorn Anma Günü',
    "HM King Maha Vajiralongkorn's Birthday": "Kral Vajiralongkorn'un Doğum Günü",
    "HM Queen Sirikit The Queen Mother's Birthday Anniversary": "Kraliçe Ana Sirikit'in Doğum Günü",
    "HM Queen Sirikit The Queen Mother's Birthday": "Kraliçe Ana Sirikit'in Doğum Günü",
    "HM Queen Sirikit The Queen Mother's Royal Cremation Ceremony": "Kraliçe Ana Sirikit'in Cenaze Töreni",
    "HM Queen Suthida's Birthday": "Kraliçe Suthida'nın Doğum Günü",
    'Hangul Day': 'Hangul (Kore Alfabesi) Günü',
    'Holiday of Svetitskhovloba, Robe of Jesus': 'Svetitskhovloba Bayramı',
    "Hung Kings' Commemoration Day": 'Hùng Kralları Anma Günü',
    'Independence Movement Day': 'Bağımsızlık Hareketi Günü',
    'Independence Restoration Day': 'Bağımsızlığın Yeniden Kazanılması Günü',
    'Independence and Unity Day': 'Bağımsızlık ve Birlik Günü',
    'Independent Czech State Restoration Day': 'Bağımsız Çek Devleti Günü',
    'Independent Czechoslovak State Day': 'Bağımsız Çekoslovak Devleti Günü',
    'January 25th Revolution and National Police Day': '25 Ocak Devrimi ve Polis Günü',
    'July 23 Revolution Day': '23 Temmuz Devrim Günü',
    'June 30 Revolution Day': '30 Haziran Devrim Günü',
    'Juneteenth National Independence Day': 'Juneteenth (Köleliğin Sona Ermesi Günü)',
    "Labor Day and International Workers' Solidarity Day": 'İşçi Bayramı',
    'Labor Thanksgiving Day': 'Emeğe Şükran Günü',
    'Liberation Day/Reunification Day': 'Kurtuluş ve Birleşme Günü',
    'Local Election Day': 'Yerel Seçim Günü',
    "Lunar New Year's Eve": 'Ay Yeni Yılı arifesi',
    'Makha Bucha': 'Makha Bucha (Budist bayramı)',
    'Marine Day': 'Deniz Günü',
    'Martin Luther King Jr. Day': 'Martin Luther King Günü',
    'Mountain Day': 'Dağ Günü',
    'National Assembly Election Day': 'Milletvekili Seçim Günü',
    "National Children's Day": 'Ulusal Çocuk Günü',
    'National Day of the Third of May': '3 Mayıs Anayasa Günü',
    'National Foundation Day': 'Ulusal Kuruluş Günü',
    'National Independence Day': 'Ulusal Bağımsızlık Günü',
    'National Unity Day': 'Ulusal Birlik Günü',
    "National Father's Day": 'Babalar Günü',
    "National Mother's Day": 'Anneler Günü',
    'Non-working day': 'Çalışılmayan gün',
    'Ohi Day': 'Ohi (Hayır) Günü',
    'Oued Ed-Dahab Day': 'Oued Ed-Dahab Günü',
    'Pancasila Day': 'Pancasila Günü',
    "Prešeren's Day, the Slovenian Cultural Holiday": 'Prešeren Günü (Sloven Kültür Bayramı)',
    'Proclamation of Independence Day': 'Bağımsızlık İlanı Günü',
    'Republic of Latvia Proclamation Day': "Letonya Cumhuriyeti'nin İlanı",
    'Respect for the Aged Day': 'Yaşlılara Saygı Günü',
    'Restoration of Independence Day': 'Bağımsızlığın Yeniden Kazanılması Günü',
    'Revolution Day': 'Devrim Günü',
    "Saint Andrew's Day": 'Aziz Andreas Günü',
    'Saint Francis of Assisi, Patron Saint of Italy': 'Assisili Aziz Francesco Günü',
    "Saint George's Day": 'Aziz Yorgi Günü',
    "Saint George's Day, Day of the Bulgarian Army": 'Aziz Yorgi Günü ve Bulgar Ordusu Günü',
    'Saint John the Baptist': 'Vaftizci Yahya Günü',
    'Saints Cyril and Methodius Day': 'Aziz Kiril ve Metodiy Günü',
    'Second Day of Lunar New Year': 'Ay Yeni Yılı 2. gün',
    'Sette Giugno': '7 Haziran (Sette Giugno)',
    'Showa Day': 'Showa Günü',
    'Sinai Liberation Day': "Sina'nın Kurtuluşu Günü",
    'Slovak National Uprising Anniversary': 'Slovak Ulusal Ayaklanması Yıldönümü',
    'Songkran Festival': 'Songkran (Tay Yeni Yılı)',
    'Sports Day': 'Spor Günü',
    'Spring Bank Holiday': 'Bahar tatili',
    'Spring Festival': 'Bahar Bayramı (Çin Yeni Yılı)',
    'State Foundation Day': 'Devletin Kuruluş Günü',
    "Struggle for Freedom and Democracy Day and International Students' Day": 'Özgürlük ve Demokrasi Mücadelesi Günü',
    'The day preceding Chuseok': 'Chuseok arifesi',
    'The day preceding Korean New Year': 'Kore Yeni Yılı arifesi',
    'The second day of Chuseok': 'Chuseok 2. gün',
    'The second day of Korean New Year': 'Kore Yeni Yılı 2. gün',
    'Third Day of Lunar New Year': 'Ay Yeni Yılı 3. gün',
    'Throne Day': 'Taht Günü',
    'Unification Day': 'Birleşme Günü',
    'Unification of the Romanian Principalities Day': "Romen Prenslikleri'nin Birleşmesi Günü",
    'Vernal Equinox Day': 'İlkbahar Ekinoksu',
    'Veterans Day': 'Gaziler Günü',
    'Victory and Homeland Thanksgiving Day and Croatian Veterans Day': 'Zafer ve Vatana Şükran Günü',
    'Vietnam Cultural Day': 'Vietnam Kültür Günü',
    'Visakha Bucha': 'Visakha Bucha (Vesak)',
    "Washington's Birthday": "Washington'ın Doğum Günü",
    'Youth Day': 'Gençlik Günü',
}
TRC.update({k: v for k, v in TRC_EK.items() if k not in TRC})


def ad(n: str) -> str:
    parca = []
    for p in n.split("; "):
        ek = ""
        m = re.match(r"^(.*?)\s*\((observed|estimated|in lieu|observed, estimated)\)$", p)
        if m:
            p, e = m.group(1), m.group(2)
            ek = " (tahmini)" if "estimated" in e else " (telafi)"
        if p.startswith("Day off"):
            p = "Day off"
        parca.append(TRC.get(p, p) + ek)
    return "; ".join(dict.fromkeys(parca))


def main():
    y0 = datetime.date.today().year
    yillar = range(y0, y0 + 3)
    out = {}
    tr = holidays.country_holidays("TR", years=yillar, language="tr")
    d = {str(k): v for k, v in sorted(tr.items())}
    # Bayram arifeleri yarım gün (13.00'ten sonra) tatildir; kütüphane eklemiyor.
    for k, v in list(d.items()):
        for b in ("Ramazan Bayramı", "Kurban Bayramı"):
            onceki = str(datetime.date.fromisoformat(k) - datetime.timedelta(days=1))
            if b in v and b not in d.get(onceki, ""):
                d.setdefault(onceki, b + " arifesi (yarım gün)")
    out["TR"] = dict(sorted(d.items()))
    for f in sorted((VERI / "duraklar").glob("*.json")):
        iso = f.stem
        try:
            h = holidays.country_holidays(iso, years=yillar, language="en_US")
        except (NotImplementedError, KeyError):
            continue
        out[iso] = {str(k): ad(v) for k, v in sorted(h.items())}
    (VERI / "tatiller.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print({k: len(v) for k, v in out.items()})


if __name__ == "__main__":
    main()
