// Isolated Spark test project. No verification codes or administrator credentials.
export const environment = {
  production: false,
  firebase: {
    apiKey: 'AIzaSyDn_9cAxQ7Sv1RofMBhBEpvZZKZqflmk-k',
    authDomain: 'cottoncart-dev.firebaseapp.com',
    projectId: 'cottoncart-dev',
    storageBucket: 'cottoncart-dev.firebasestorage.app',
    messagingSenderId: '1082842202777',
    appId: '1:1082842202777:web:112d4d514ef7f7f909ae08'
  }
};
export async function localOtp(_phoneNumber: string, _verificationId: string) { return ''; }
