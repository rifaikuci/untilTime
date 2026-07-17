// WebClient.js - Singleton API Client

import axios from 'axios';
import { getDeviceInfo } from "../util/deviceInfo";

let webClientInstance = null;

const createWebClient = async () => {
  if (webClientInstance) {
    return webClientInstance;
  }

  try {
    const deviceInfo = await getDeviceInfo();

    webClientInstance = axios.create({
      baseURL: 'https://rifaikuci.com/untilTime/',
      // baseURL: 'http://192.168.1.43/rifaikuci.com/untilTime/',
      timeout: 15000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Response interceptor for error handling
    webClientInstance.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response) {
          console.error('API Error:', error.response.status, error.response.data);
        } else if (error.request) {
          // Offline/erişilemez durum genelde çağıran taraf tarafından zaten ele alınıyor
          // (yerel state + kuyruk); RN'in kırmızı hata ekranını tetiklememek için warn.
          console.warn('Network Error:', error.message);
        }
        return Promise.reject(error);
      }
    );

    return webClientInstance;
  } catch (error) {
    console.error('Error creating WebClient:', error);
    throw error;
  }
};

// Reset the singleton (useful for logout/re-init)
export const resetWebClient = () => {
  webClientInstance = null;
};

export default createWebClient;
