import { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } from "@react-native-google-signin/google-signin";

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
    if (!idToken) {
      return { cancelled: false, error: "Google idToken alınamadı." };
    }

    return { cancelled: false, idToken };
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED) {
      return { cancelled: true };
    }
    return { cancelled: false, error: error?.message || "Google ile giriş başarısız." };
  }
};
