import { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } from "@react-native-google-signin/google-signin";
import { t } from "./i18n";

const WEB_CLIENT_ID = "1026255945700-o5q09i3viqk8865ct6bcc5a159d6d990.apps.googleusercontent.com";
const IOS_CLIENT_ID = "1026255945700-fdjt6jj0u8r33bu4hka6ulti8ldg3sea.apps.googleusercontent.com";

let isConfigured = false;

const ensureConfigured = () => {
  if (isConfigured) return;
  GoogleSignin.configure({
    webClientId: WEB_CLIENT_ID,
    iosClientId: IOS_CLIENT_ID,
    offlineAccess: false,
  });
  isConfigured = true;
};

export const getGoogleIdToken = async () => {
  ensureConfigured();

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();

    if (!isSuccessResponse(response)) {
      return { cancelled: true };
    }

    const idToken = response.data?.idToken;
    // Token alındıktan sonra Google oturumu kapatılır: bir sonraki denemede hesap seçimi yeniden sorulur.
    GoogleSignin.signOut().catch(() => {});
    if (!idToken) {
      return { cancelled: false, error: t("Google ile giriş başarısız.") };
    }

    return { cancelled: false, idToken };
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED) {
      return { cancelled: true };
    }
    if (isErrorWithCode(error) && error.code === statusCodes.IN_PROGRESS) return { cancelled: true };
    return { cancelled: false, error: t("Google ile giriş başarısız.") };
  }
};
