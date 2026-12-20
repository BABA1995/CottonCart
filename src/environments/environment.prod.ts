export const environment = {
  production: true,
  firebase: {
    apiKey: 'AIzaSyBwHxKayjgqtSy_nG76f_Gy9xL80huWTG8',
    authDomain: 'cottoncart-86c3e.firebaseapp.com',
    projectId: 'cottoncart-86c3e',
    storageBucket: 'cottoncart-86c3e.firebasestorage.app',
    messagingSenderId: '165250435303',
    appId: '1:165250435303:web:897824335f4fd3262f7a42'
  },
  googleMapsApiKey: ''
};

export async function localOtp(_phoneNumber: string, _verificationId: string): Promise<string> {
  return '';
}
