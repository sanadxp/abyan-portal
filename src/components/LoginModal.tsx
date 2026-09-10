import { useState } from 'react';
import { Modal, Field, inputCls, Button } from './ui';
import { useAuth } from '../auth';

export const LoginModal = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await login(username.trim(), password);
      setUsername('');
      setPassword('');
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'فشل الدخول');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="تسجيل الدخول">
      <form onSubmit={submit} className="space-y-4">
        {err && (
          <div className="text-sm text-[#ffb4ab] bg-[rgba(248,113,113,0.12)] border border-[rgba(255,180,171,0.25)] rounded-xl px-3 py-2">{err}</div>
        )}
        <Field label="اسم المستخدم">
          <input className={inputCls} value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
        </Field>
        <Field label="كلمة المرور">
          <input
            type="password"
            className={inputCls}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? 'جارٍ الدخول...' : 'دخول'}
        </Button>
      </form>
    </Modal>
  );
};
