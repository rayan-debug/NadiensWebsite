import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { getSettings } from '@/lib/content';
import { LoginForm } from './LoginForm';

export const metadata = { title: 'Sign in' };

export default async function LoginPage() {
  if (await getUser()) redirect('/admin');
  const s = await getSettings();
  return (
    <div className="login">
      <div className="login-art">
        <p style={{ letterSpacing: '0.16em', textTransform: 'uppercase', fontSize: 12, color: '#a4978a' }}>{s.honorific} {s.fullName}</p>
        <h2>Your lectures, writing <em>&amp;</em> profile — in one place.</h2>
        <p style={{ color: '#a4978a', fontSize: 13 }}>Content studio</p>
      </div>
      <div className="login-form"><LoginForm /></div>
    </div>
  );
}
