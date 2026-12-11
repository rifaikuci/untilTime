import React, { useState } from "react";
import { ActivityIndicator, Linking, Modal, Platform, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { IconBtn, T } from "../../components/ui";
import { useTheme } from "../../constants/ThemeContext";
import { getLang, t } from "../../util/i18n";

// Yasal metinler uygulamaya kopyalanmaz: tek kaynak web'deki sayfadır (güncellenince burada da güncel).
// Sitenin menüleri ve alt bilgisi gizlenir, yalnızca metnin kendisi görünür.
const SITE = "https://untiltime.app/";
export const LEGAL = {
  privacy: { path: "gizlilik/", title: "Gizlilik ve KVKK" },
  safety: { path: "veri-guvenligi/", title: "Veri güvenliği" },
};

const hideChrome = (dark) => `
  (function () {
    document.documentElement.setAttribute('data-theme', '${dark ? "dark" : "light"}');
    var s = document.createElement('style');
    s.textContent = '.skip-link,.topbar,.tabbar,.footer,.legal-tabs{display:none!important}body{padding-top:0!important;padding-bottom:24px!important}main{padding-top:8px!important}';
    (document.head || document.documentElement).appendChild(s);
  })();
  true;
`;

const LegalSheet = ({ kind, onClose }) => {
  const { colors, isDark } = useTheme();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const page = LEGAL[kind];
  const uri = page ? `${SITE}${page.path}?lang=${getLang()}` : null;

  return (
    <Modal visible={!!page} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} onShow={() => { setLoading(true); setFailed(false); }}>
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10 }}>
          <T w="displaySemibold" s={19} style={{ flex: 1 }} numberOfLines={1}>{page ? t(page.title) : ""}</T>
          <IconBtn icon="close" label={t("Kapat")} onPress={onClose} />
        </View>
        {uri ? (
          <View style={{ flex: 1 }}>
            {failed ? (
              <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 8 }}>
                <T s={40}>📄</T>
                <T w="displayMedium" s={18} style={{ textAlign: "center" }}>{t("Metin şu an yüklenemedi")}</T>
                <T c="text2" style={{ textAlign: "center" }}>{t("İnternet bağlantınızı kontrol edin.")}</T>
              </View>
            ) : (
              <WebView
                source={{ uri }}
                style={{ flex: 1, backgroundColor: colors.bg }}
                injectedJavaScriptBeforeContentLoaded={hideChrome(isDark)}
                injectedJavaScript={hideChrome(isDark)}
                onLoadEnd={() => setLoading(false)}
                onError={() => setFailed(true)}
                onHttpError={() => setFailed(true)}
                // Metnin içindeki başka bağlantılar (e-posta, dış siteler) uygulama dışında açılır.
                onShouldStartLoadWithRequest={(req) => {
                  if (req.url.split("#")[0] === uri || req.isTopFrame === false) return true;
                  // iOS'ta sitenin kendi yönlendirmeleri (tıklama dışı) sayfada kalır; Android tıklamayı ayırt etmez.
                  if (Platform.OS === "ios" && req.navigationType !== "click" && req.url.startsWith(SITE)) return true;
                  Linking.openURL(req.url).catch(() => {});
                  return false;
                }}
                setSupportMultipleWindows={false}
              />
            )}
            {loading && !failed ? <ActivityIndicator style={{ position: "absolute", top: 40, alignSelf: "center" }} color={colors.primary} /> : null}
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
};

export default LegalSheet;
