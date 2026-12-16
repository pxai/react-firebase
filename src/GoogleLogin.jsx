// GoogleLogin.js
import React from 'react';
import { LogIn } from "lucide-react";
import { signInWithPopup } from "firebase/auth";
import { auth, googleProvider } from "./firebase";

function GoogleLogin() {
  const handleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      console.log("Logged in, User Info:", result, result.user);
    } catch (error) {
      console.error(error);
      alert(error.message);
    }
  };

  return (
    <button type="button" className="primary sign-in" onClick={handleLogin}>
      <LogIn className="icon" aria-hidden="true" />
      <span className="sign-in-long">Sign in with Google</span>
      <span className="sign-in-short">Sign in</span>
    </button>
  );
}

export default GoogleLogin;
