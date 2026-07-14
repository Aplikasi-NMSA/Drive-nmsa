import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyD6uPMDBWixBtqBK8_04nNXLCvy9s75DIg",
  authDomain: "penyimpanan-nmsa.firebaseapp.com",
  projectId: "penyimpanan-nmsa",
  storageBucket: "penyimpanan-nmsa.firebasestorage.app",
  messagingSenderId: "699383006425",
  appId: "1:699383006425:web:99dcff15e26872e4e0aac8"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export const addDriveAccount = async () => {
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/drive');
  provider.setCustomParameters({
    prompt: 'select_account'
  });
  
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;
  
  if (!accessToken) throw new Error('No access token received');
  
  return { 
    user: result.user, 
    accessToken 
  };
};
