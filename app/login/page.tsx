// /app/login/page.tsx
'use client'; // This directive is required if you're using client-side features like hooks

import Menu from '@/components/Menu';
import { Button, Link } from '@mui/material';
import React, { useState } from 'react';
import { useAuth } from "../AuthContext"
import { useRouter } from 'next/navigation';

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { signInWithGoogle, signInWithEmail } = useAuth();
  const router = useRouter();

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await signInWithEmail(email, password);
      router.push('/'); // Redirect on success
    } catch (error) {
      console.error('Login failed:', error);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      await signInWithGoogle();
      router.push('/');
    } catch (error) {
      console.error('Google login failed:', error);
    }
  };

  return (
    <div>
      <Menu />
      <div style={{ marginTop: "30px" }} className="flex flex-col justify-center items-center">
        <form onSubmit={handleEmailLogin}>
          {/* <div style={{ marginBottom: '10px' }}>
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={{ width: '100%', padding: '8px', marginTop: '5px' }}
            />
          </div>
          <div style={{ marginBottom: '20px' }}>
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{ width: '100%', padding: '8px', marginTop: '5px' }}
            />
          </div> */}
          {/* <button
            type="submit"
            style={{
              padding: '10px 20px',
              backgroundColor: '#007bff',
              color: 'white',
              border: 'none',
              cursor: 'pointer',
              width: '100%',
            }}
          >
            Log In
          </button> */}
          <button
            onClick={handleGoogleLogin}
            className="font-bold"
            style={{
              marginTop: "10px",
              padding: '10px 20px',
              color: 'black',
              backgroundColor: 'white',
              border: "black 1px solid",
              borderRadius: "50px",
              cursor: 'pointer',
            }}
          >
            <div className="flex justify-center items-center">
              <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Google_%22G%22_logo.svg/1200px-Google_%22G%22_logo.svg.png" width="25" />
              <span style={{ marginLeft: "10px" }}>Log In With Google</span>
            </div>
          </button>
          {/* <Link href="/createAccount">
            <Button color="inherit">Create Account</Button>
          </Link>
          <Link href="/forgotPassword">
            <Button color="inherit">Forgot password?</Button>
          </Link> */}
        </form>
      </div>
    </div>
  );
};

export default LoginPage;
