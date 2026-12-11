import { Linking, Share } from "react-native";
import { t } from "./i18n";

export const CONTACT_EMAIL = "info@untiltime.app";

// E-posta yazma ekranını açar. Mail uygulaması silinmişse ya da kurulu değilse mailto: açılmaz
// (iOS hata verir); sırayla Gmail ve Outlook denenir, hiçbiri yoksa adres paylaşım ekranıyla verilir
// (oradan kopyalanabilir ya da başka bir uygulamayla gönderilebilir).
export const openMail = async (to = CONTACT_EMAIL) => {
  const subject = encodeURIComponent("untilTime");
  const urls = [
    `mailto:${to}?subject=${subject}`,
    `googlegmail:///co?to=${to}&subject=${subject}`,
    `ms-outlook://compose?to=${to}&subject=${subject}`,
  ];
  for (const url of urls) {
    try {
      await Linking.openURL(url);
      return;
    } catch (error) {
      // Bu uygulama yok; sıradakini dene.
    }
  }
  Share.share({ message: to, title: t("İletişim") }).catch(() => {});
};
